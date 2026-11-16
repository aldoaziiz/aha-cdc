<template>
  <div class="pa-4">
    <h1 class="text-h4 font-weight-bold mb-2">Payments</h1>
    <p class="text-body-2 text-medium-emphasis mb-6">Pilih beberapa registrasi yang belum ditagih untuk membuat satu invoice.</p>

    <v-alert v-if="notice" type="success" variant="tonal" class="mb-4">
      Invoice {{ notice.invoice_number }} berhasil dibuat dengan total {{ formatCurrency(notice.total_amount) }}.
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
        <v-btn color="primary" :disabled="selected.length < 2" :loading="saving" @click="generateCombined">Buat Satu Invoice</v-btn>
      </v-card-actions>
    </v-card>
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
const formatCurrency = value => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0))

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

const generateCombined = async () => {
  if (selected.value.length < 2 || selectionError.value) return
  saving.value = true
  try {
    const response = await api.post('/billings/generate-combined', { registration_ids: selected.value.map(item => item.id) })
    notice.value = response.data.data
    selected.value = []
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
