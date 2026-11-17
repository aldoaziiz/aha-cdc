<template>
  <div class="pa-4">
    <h1 class="text-h4 font-weight-bold mb-2">Payments</h1>
    <p class="text-body-2 text-medium-emphasis mb-6">Pilih beberapa registrasi yang belum ditagih untuk membuat satu invoice.</p>

    <v-alert v-if="notice" type="success" variant="tonal" class="mb-4">
      Invoice {{ notice.invoice_number }} berhasil dibuat dengan total {{ formatCurrency(notice.total_amount) }}.
      <span v-if="Number(notice.total_amount) === 0"> Status otomatis Paid karena seluruh tagihan didiskon.</span>
      <a :href="`/invoice/${notice.invoice_token}`" target="_blank">Buka invoice</a>
    </v-alert>

    <v-card>
      <v-card-text>
        <v-text-field v-model="search" label="Cari nomor registrasi atau nama anak" prepend-inner-icon="mdi-magnify" clearable />
        <v-alert v-if="selectionError" type="warning" variant="tonal" class="mb-3">{{ selectionError }}</v-alert>
        <v-data-table-server
          v-model="selected"
          :headers="headers"
          :items="items"
          :items-length="total"
          :loading="loading"
          :page="page"
          :items-per-page="perPage"
          item-value="id"
          return-object
          show-select
          @update:options="updateOptions"
        >
          <template #item.child.name="{ item }">{{ item.child?.name || '-' }}</template>
          <template #item.programs="{ item }">{{ item.programs?.map(program => program.name).join(', ') || '-' }}</template>
          <template #item.program_total="{ item }">{{ formatCurrency(item.programs?.reduce((sum, program) => sum + Number(program.pivot?.price || program.price || 0), 0)) }}</template>
        </v-data-table-server>
      </v-card-text>
      <v-card-actions class="justify-space-between px-4 pb-4">
        <div>{{ selected.length }} dipilih · Total {{ formatCurrency(selectedTotal) }}</div>
        <v-btn color="primary" :disabled="selected.length < 2" :loading="saving || previewLoading" @click="openCombinedPreview">Buat Satu Invoice</v-btn>
      </v-card-actions>
    </v-card>

    <v-dialog v-model="previewOpen" max-width="900" scrollable persistent>
      <v-card rounded="xl">
        <v-card-title class="d-flex justify-space-between align-center">
          <div class="text-h6 font-weight-bold">Review Combined Invoice</div>
          <v-btn icon variant="text" :disabled="saving" @click="previewOpen = false">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </v-card-title>
        <v-divider />

        <v-card-text v-if="previewLoading" class="py-8 text-center">
          <v-progress-circular indeterminate color="primary" />
          <div class="mt-3">Loading billing items...</div>
        </v-card-text>

        <v-card-text v-else-if="previewItems.length">
          <v-alert v-if="previewError" type="error" variant="tonal" class="mb-4">{{ previewError }}</v-alert>
          <v-alert type="info" variant="tonal" density="compact" class="mb-4">
            Discounts are saved on this invoice only. Program prices will not be changed.
          </v-alert>
          <v-card v-for="line in previewItems" :key="line.registration_program_id" variant="outlined" class="pa-4 mb-3">
            <div class="d-flex justify-space-between flex-wrap ga-2">
              <div>
                <div class="text-caption text-medium-emphasis">{{ line.registration_number }} · {{ line.child_name || '-' }}</div>
                <div class="font-weight-medium">{{ line.description }}</div>
              </div>
              <div class="text-body-2 text-medium-emphasis">{{ formatCurrency(line.price) }} × {{ line.quantity }}</div>
            </div>
            <v-row align="center" class="mt-2">
              <v-col cols="12" sm="6">
                <v-text-field
                  v-model.number="line.discount_amount"
                  type="number"
                  label="Discount Amount"
                  prefix="Rp"
                  min="0"
                  :max="line.subtotal"
                  step="1"
                  variant="outlined"
                  :error-messages="discountAmountError(line) ? [discountAmountError(line)] : []"
                />
              </v-col>
              <v-col cols="12" sm="6">
                <div class="text-caption text-medium-emphasis">After Discount</div>
                <div v-if="discountAmountError(line)" class="font-weight-medium text-error">Fix invalid discount</div>
                <div v-else class="font-weight-medium">{{ formatCurrency(netItemTotal(line)) }}</div>
              </v-col>
            </v-row>
          </v-card>

          <v-divider class="my-4" />
          <div class="d-flex justify-space-between py-1"><span>Subtotal</span><span>{{ formatCurrency(previewSubtotal) }}</span></div>
          <div class="d-flex justify-space-between py-1">
            <span>Discount</span>
            <span v-if="hasInvalidDiscount" class="text-error">Fix invalid discount</span>
            <span v-else>{{ previewDiscount > 0 ? '-' + formatCurrency(previewDiscount) : '-' }}</span>
          </div>
          <div class="d-flex justify-space-between text-h6 font-weight-bold mt-2">
            <span>Total</span>
            <span v-if="previewTotal !== null">{{ formatCurrency(previewTotal) }}</span>
            <span v-else class="text-error text-body-2">Fix invalid discount</span>
          </div>
          <v-alert v-if="previewTotal === 0" type="success" variant="tonal" density="compact" class="mt-4">
            The invoice will be marked Paid automatically because its total is Rp0.
          </v-alert>
        </v-card-text>
        <v-card-text v-else-if="previewError">
          <v-alert type="error" variant="tonal">{{ previewError }}</v-alert>
        </v-card-text>

        <v-divider />
        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="previewOpen = false">Cancel</v-btn>
          <v-btn
            color="primary"
            prepend-icon="mdi-file-document-check"
            :loading="saving"
            :disabled="previewLoading || !previewItems.length || hasInvalidDiscount"
            @click="generateCombined"
          >
            Generate
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-snackbar v-model="snackbar" color="error">{{ errorMessage }}</v-snackbar>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import debounce from 'lodash/debounce'
import api from '@/services/api'

const items = ref([])
const selected = ref([])
const search = ref('')
const page = ref(1)
const perPage = ref(10)
const total = ref(0)
const loading = ref(false)
const saving = ref(false)
const previewOpen = ref(false)
const previewLoading = ref(false)
const previewError = ref('')
const previewItems = ref([])
const snackbar = ref(false)
const errorMessage = ref('')
const selectionError = ref('')
const notice = ref(null)

const headers = [
  { title: 'Registration No.', key: 'registration_number' },
  { title: 'Child', key: 'child.name' },
  { title: 'Clinic', key: 'clinic.name' },
  { title: 'Payer', key: 'payer.name' },
  { title: 'Programs', key: 'programs', sortable: false },
  { title: 'Subtotal', key: 'program_total', sortable: false },
]

const selectedTotal = computed(() => selected.value.reduce((total, registration) => total + (registration.programs || []).reduce((sum, program) => sum + Number(program.pivot?.price || program.price || 0), 0), 0))
const previewSubtotal = computed(() => previewItems.value.reduce((sum, item) => sum + Number(item.subtotal || 0), 0))
const previewDiscount = computed(() => previewItems.value.reduce((sum, item) => sum + Number(item.discount_amount || 0), 0))
const hasInvalidDiscount = computed(() => previewItems.value.some(item => discountAmountError(item)))
const previewTotal = computed(() => hasInvalidDiscount.value ? null : previewSubtotal.value - previewDiscount.value)
const formatCurrency = value => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0))
const netItemTotal = item => Math.max(0, Number(item?.subtotal || 0) - Number(item?.discount_amount || 0))
const discountAmountError = item => {
  const amount = item?.discount_amount === '' || item?.discount_amount == null ? 0 : Number(item.discount_amount)
  const subtotal = Number(item?.subtotal || 0)
  if (!Number.isFinite(amount) || amount < 0 || !Number.isInteger(amount)) return 'Enter a whole rupiah amount of zero or more.'
  if (amount > subtotal) return `Discount cannot exceed ${formatCurrency(subtotal)}.`
  return ''
}

const fetchItems = async () => {
  loading.value = true
  try {
    const response = await api.get('/billings/eligible-registrations', { params: { search: search.value, page: page.value, per_page: perPage.value } })
    items.value = response.data.data
    total.value = response.data.total
    selectionError.value = ''
  } catch (error) {
    errorMessage.value = error.response?.data?.message || 'Gagal memuat registrasi.'
    snackbar.value = true
  } finally {
    loading.value = false
  }
}

const debouncedFetch = debounce(() => { page.value = 1; fetchItems() }, 350)
watch(search, debouncedFetch)

const updateOptions = options => {
  if (options.page !== page.value || options.itemsPerPage !== perPage.value) {
    page.value = options.page
    perPage.value = options.itemsPerPage
    fetchItems()
  }
}

watch(selected, current => {
  if (current.length < 2) { selectionError.value = ''; return }
  const clinicIds = new Set(current.map(item => item.clinic_id))
  const payerIds = new Set(current.map(item => item.payer_id))
  selectionError.value = clinicIds.size > 1 || payerIds.size > 1 ? 'Pilih registrasi dengan klinik dan payer yang sama.' : ''
}, { deep: true })

const openCombinedPreview = async () => {
  if (selected.value.length < 2 || selectionError.value) return
  previewOpen.value = true
  previewLoading.value = true
  previewError.value = ''
  previewItems.value = []
  try {
    const response = await api.post('/billings/combined-preview', {
      registration_ids: selected.value.map(item => item.id),
    })
    previewItems.value = (response.data.data.items || []).map(item => ({ ...item, discount_amount: 0 }))
  } catch (error) {
    previewError.value = error.response?.data?.message || 'Gagal memuat preview invoice.'
  } finally {
    previewLoading.value = false
  }
}

const generateCombined = async () => {
  if (selected.value.length < 2 || selectionError.value || hasInvalidDiscount.value) return
  saving.value = true
  try {
    const response = await api.post('/billings/generate-combined', {
      registration_ids: selected.value.map(item => item.id),
      discounts: previewItems.value.map(item => ({
        registration_program_id: item.registration_program_id,
        discount_amount: item.discount_amount || 0,
      })),
    })
    notice.value = response.data.data
    selected.value = []
    previewOpen.value = false
    await fetchItems()
  } catch (error) {
    errorMessage.value = error.response?.data?.message || 'Gagal membuat invoice gabungan.'
    snackbar.value = true
    await fetchItems()
  } finally {
    saving.value = false
  }
}

onMounted(fetchItems)
</script>
