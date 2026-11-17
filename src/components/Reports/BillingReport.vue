<template>
  <v-container fluid class="pa-6 billing-report">
    <div class="mb-6">
      <h1 class="text-h4 font-weight-bold mb-1">Billing Report</h1>
      <div class="text-body-2 text-medium-emphasis">
        Review registration billing and payment status.
      </div>
    </div>

    <v-card rounded="lg" elevation="1" class="mb-6">
      <div class="section-title">Report Period</div>
      <v-divider />
      <v-card-text>
        <v-row align="center">
          <v-col cols="12" sm="6" md="3">
            <v-select
              v-model="filters.startMonth"
              :items="months"
              item-title="title"
              item-value="value"
              label="Start Month"
              variant="outlined"
              density="comfortable"
              hide-details
            />
          </v-col>
          <v-col cols="12" sm="6" md="3">
            <v-select
              v-model="filters.endMonth"
              :items="months"
              item-title="title"
              item-value="value"
              label="End Month"
              variant="outlined"
              density="comfortable"
              hide-details
            />
          </v-col>
          <v-col cols="12" sm="6" md="2">
            <v-select
              v-model="filters.year"
              :items="years"
              label="Year"
              variant="outlined"
              density="comfortable"
              hide-details
            />
          </v-col>
          <v-col cols="12" md="4" class="d-flex ga-2">
            <v-btn color="primary" prepend-icon="mdi-filter-outline" :loading="loading" @click="loadReport">
              Apply
            </v-btn>
            <v-btn variant="outlined" prepend-icon="mdi-refresh" :disabled="loading" @click="resetFilters">
              Reset
            </v-btn>
          </v-col>
        </v-row>
      </v-card-text>
    </v-card>

    <v-row class="mb-2">
      <v-col cols="12" sm="6" xl="3">
        <v-card color="orange-darken-1" class="summary-card">
          <div><div class="summary-label">Total Billing</div><div class="summary-value">{{ formatCurrency(summary.total_billing) }}</div></div>
          <v-avatar color="white" variant="tonal"><v-icon>mdi-receipt-text-outline</v-icon></v-avatar>
        </v-card>
      </v-col>
      <v-col cols="12" sm="6" xl="3">
        <v-card color="green" class="summary-card">
          <div><div class="summary-label">Total Paid</div><div class="summary-value">{{ formatCurrency(summary.total_paid) }}</div></div>
          <v-avatar color="white" variant="tonal"><v-icon>mdi-cash-check</v-icon></v-avatar>
        </v-card>
      </v-col>
      <v-col cols="12" sm="6" xl="3">
        <v-card color="amber" class="summary-card">
          <div><div class="summary-label">Total Unpaid</div><div class="summary-value">{{ formatCurrency(summary.total_unpaid) }}</div></div>
          <v-avatar color="white" variant="tonal"><v-icon>mdi-cash-clock</v-icon></v-avatar>
        </v-card>
      </v-col>
      <v-col cols="12" sm="6" xl="3">
        <v-card color="cyan-darken-1" class="summary-card">
          <div><div class="summary-label">Total Registrations</div><div class="summary-value">{{ summary.total_registrations }}</div></div>
          <v-avatar color="white" variant="tonal"><v-icon>mdi-account-multiple-outline</v-icon></v-avatar>
        </v-card>
      </v-col>
    </v-row>

    <v-card rounded="lg" elevation="1" class="mb-6">
      <div class="section-title">Billing Filters</div>
      <v-divider />
      <v-card-text>
        <v-row>
          <v-col cols="12" md="4">
            <v-text-field v-model="filters.registrationNumber" label="Registration Number" variant="outlined" density="comfortable" hide-details />
          </v-col>
          <v-col cols="12" md="4">
            <v-text-field v-model="filters.invoiceNumber" label="Invoice Number" variant="outlined" density="comfortable" hide-details />
          </v-col>
          <v-col cols="12" md="4">
            <v-text-field v-model="filters.childName" label="Child Name" variant="outlined" density="comfortable" hide-details />
          </v-col>
          <v-col cols="12" md="4">
            <v-select
              v-model="filters.programCategoryId"
              :items="programCategories"
              item-title="name"
              item-value="id"
              label="Program Category"
              variant="outlined"
              density="comfortable"
              clearable
              hide-details
            />
          </v-col>
          <v-col cols="12" md="4">
            <v-select
              v-model="filters.paymentStatusId"
              :items="paymentStatuses"
              item-title="name"
              item-value="id"
              label="Payment Status"
              variant="outlined"
              density="comfortable"
              clearable
              hide-details
            />
          </v-col>
        </v-row>
        <div class="d-flex ga-2 mt-2">
          <v-btn color="primary" prepend-icon="mdi-magnify" :loading="loading" @click="loadReport">
            Apply Filters
          </v-btn>
          <v-btn variant="outlined" prepend-icon="mdi-filter-off-outline" :disabled="loading" @click="resetBillingFilters">
            Reset Filters
          </v-btn>
        </div>
      </v-card-text>
    </v-card>

    <v-card rounded="lg" elevation="1">
      <div class="pa-5">
        <div class="text-h6 font-weight-medium">Billing Records</div>
        <div class="text-body-2 text-medium-emphasis mt-1">
          Each row shows the amount for that registration. An invoice number can appear on multiple rows when one invoice covers several registrations.
        </div>
      </div>
      <v-divider />
      <div class="table-wrapper">
        <v-data-table
          :headers="headers"
          :items="rows"
          :loading="loading"
          :items-per-page="10"
          :items-per-page-options="[10, 25, 50, 100]"
          class="billing-table"
        >
          <template #item.total_billing="{ item }">
            <span class="text-no-wrap">{{ formatCurrency(item.total_billing) }}</span>
          </template>
          <template #item.discount_amount="{ item }">
            <span class="text-no-wrap">{{ formatCurrency(item.discount_amount) }}</span>
          </template>
          <template #item.payment_status="{ item }">
            <v-chip size="small" :color="statusColor(item.payment_status)" variant="tonal">
              {{ item.payment_status || 'Unknown' }}
            </v-chip>
          </template>
          <template #no-data>
            <div class="py-10 text-center text-medium-emphasis">No billing records found for these filters.</div>
          </template>
        </v-data-table>
      </div>
    </v-card>

    <v-snackbar v-model="snackbar.show" :timeout="3500" color="error" location="top right">
      {{ snackbar.message }}
    </v-snackbar>
  </v-container>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import api from '@/services/api'

interface BillingRow {
  registration_id: number
  registration_number: string
  billing_id: number
  invoice_number: string
  child_name: string
  program_categories: string
  discount_amount: number
  total_billing: number
  payment_status_id: number
  payment_status: string
  invoice_date: string
}

interface LookupItem {
  id: number
  name: string
}

const currentYear = new Date().getFullYear()
const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
].map((title, index) => ({ title, value: index + 1 }))
const years = Array.from({ length: 6 }, (_, index) => currentYear - 4 + index)

const filters = reactive({
  year: currentYear,
  startMonth: 1,
  endMonth: 12,
  registrationNumber: '',
  invoiceNumber: '',
  childName: '',
  programCategoryId: null as number | null,
  paymentStatusId: null as number | null,
})

const loading = ref(false)
const rows = ref<BillingRow[]>([])
const programCategories = ref<LookupItem[]>([])
const paymentStatuses = ref<LookupItem[]>([])
const summary = reactive({
  total_billing: 0,
  total_paid: 0,
  total_unpaid: 0,
  total_registrations: 0,
})
const snackbar = reactive({ show: false, message: '' })

const headers = [
  { title: 'Registration Number', key: 'registration_number', sortable: true, minWidth: '170px' },
  { title: 'Invoice Number', key: 'invoice_number', sortable: true, minWidth: '160px' },
  { title: 'Child Name', key: 'child_name', sortable: true, minWidth: '170px' },
  { title: 'Program Category', key: 'program_categories', sortable: true, minWidth: '190px' },
  { title: 'Discount', key: 'discount_amount', sortable: true, align: 'end' as const, minWidth: '130px' },
  { title: 'Total Billing', key: 'total_billing', sortable: true, align: 'end' as const, minWidth: '145px' },
  { title: 'Payment Status', key: 'payment_status', sortable: true, minWidth: '130px' },
]

const formatCurrency = (value: number | string | null | undefined) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0))

const statusColor = (status: string) => {
  switch (status?.toLowerCase()) {
    case 'paid': return 'success'
    case 'waiting': return 'info'
    case 'unpaid': return 'warning'
    default: return 'grey'
  }
}

const loadReport = async () => {
  if (filters.startMonth > filters.endMonth) {
    snackbar.message = 'Start month cannot be greater than end month.'
    snackbar.show = true
    return
  }

  loading.value = true
  try {
    const response = await api.get('/reports/billing', {
      params: {
        year: filters.year,
        start_month: filters.startMonth,
        end_month: filters.endMonth,
        registration_number: filters.registrationNumber || undefined,
        invoice_number: filters.invoiceNumber || undefined,
        child_name: filters.childName || undefined,
        program_category_id: filters.programCategoryId || undefined,
        payment_status_id: filters.paymentStatusId || undefined,
      },
    })

    const data = response.data
    rows.value = data.data ?? []
    programCategories.value = data.program_categories ?? []
    paymentStatuses.value = data.payment_statuses ?? []
    Object.assign(summary, data.summary ?? {})
  } catch (error: any) {
    console.error('Failed to load billing report:', error)
    if (error.response?.status !== 401) {
      snackbar.message = error.response?.data?.message ?? 'Failed to load billing report.'
      snackbar.show = true
    }
  } finally {
    loading.value = false
  }
}

const resetFilters = () => {
  filters.year = currentYear
  filters.startMonth = 1
  filters.endMonth = 12
  filters.registrationNumber = ''
  filters.invoiceNumber = ''
  filters.childName = ''
  filters.programCategoryId = null
  filters.paymentStatusId = null
  loadReport()
}

const resetBillingFilters = () => {
  filters.registrationNumber = ''
  filters.invoiceNumber = ''
  filters.childName = ''
  filters.programCategoryId = null
  filters.paymentStatusId = null
  loadReport()
}

onMounted(loadReport)
</script>

<style scoped>
.section-title {
  padding: 14px 16px;
  font-size: 1.1rem;
  font-weight: 500;
}

.summary-card {
  min-height: 94px;
  padding: 18px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: white;
}

.summary-label {
  font-size: 0.9rem;
  opacity: 0.88;
}

.summary-value {
  margin-top: 5px;
  font-size: 1rem;
  font-weight: 700;
}

.table-wrapper {
  width: 100%;
  overflow-x: auto;
}

.billing-table {
  min-width: 920px;
}

.billing-table :deep(th) {
  white-space: nowrap;
}
</style>
