<template>
  <v-container fluid class="pa-6">
    <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-5">
      <div>
        <h1 class="text-h4 font-weight-bold">Assessment Reports</h1>
        <div class="text-body-1 text-medium-emphasis mt-1">Buat dan kelola laporan hasil asesmen anak.</div>
      </div>
      <v-btn color="primary" prepend-icon="mdi-plus" @click="openCreate">Buat Laporan</v-btn>
    </div>

    <v-card rounded="lg">
      <v-card-text>
        <v-row>
          <v-col cols="12" md="8">
            <v-text-field
              v-model="search"
              label="Cari nama anak, asesor, atau jenis asesmen"
              prepend-inner-icon="mdi-magnify"
              variant="outlined"
              density="comfortable"
              hide-details
              clearable
            />
          </v-col>
          <v-col cols="12" md="4">
            <v-select
              v-model="statusFilter"
              :items="statusOptions"
              item-title="title"
              item-value="value"
              label="Status"
              variant="outlined"
              density="comfortable"
              hide-details
            />
          </v-col>
        </v-row>
      </v-card-text>

      <v-data-table-server
        v-model:items-per-page="itemsPerPage"
        v-model:page="page"
        :headers="headers"
        :items="reports"
        :items-length="totalItems"
        :loading="loading"
        item-value="id"
        @update:options="fetchReports"
      >
        <template #item.assessment_date="{ item }">{{ formatDate(item.assessment_date) }}</template>
        <template #item.child="{ item }">{{ item.child_snapshot?.name || '-' }}</template>
        <template #item.assessor="{ item }">{{ item.assessor_name_snapshot || '-' }}</template>
        <template #item.creator="{ item }">{{ item.creator?.name || '-' }}</template>
        <template #item.status="{ item }">
          <v-chip size="small" :color="item.status === 'published' ? 'success' : 'warning'" variant="tonal">
            {{ item.status === 'published' ? 'Published' : 'Draft' }}
          </v-chip>
        </template>
        <template #item.actions="{ item }">
          <v-menu location="bottom end">
            <template #activator="{ props }">
              <v-btn v-bind="props" variant="outlined" size="small" append-icon="mdi-chevron-down">Action</v-btn>
            </template>
            <v-list density="compact" min-width="190">
              <v-list-item prepend-icon="mdi-eye-outline" title="Lihat" @click="openView(item)" />
              <v-list-item prepend-icon="mdi-file-pdf-box" title="Preview PDF" @click="previewPdf(item.id)" />
              <v-list-item
                prepend-icon="mdi-download"
                title="Download PDF"
                :disabled="downloadLoading"
                @click="downloadPdf(item.id)"
              />
              <v-list-item
                v-if="isOwner(item) && item.status === 'draft'"
                prepend-icon="mdi-pencil-outline"
                title="Edit Draft"
                @click="openEdit(item)"
              />
              <v-list-item
                v-if="isOwner(item) && item.status === 'draft'"
                prepend-icon="mdi-publish"
                title="Publish"
                @click="publishReport(item)"
              />
              <v-list-item
                v-if="isOwner(item)"
                prepend-icon="mdi-delete-outline"
                title="Hapus Permanen"
                base-color="error"
                @click="deleteReport(item)"
              />
            </v-list>
          </v-menu>
        </template>
        <template #no-data>
          <div class="pa-8 text-center text-medium-emphasis">Belum ada laporan asesmen.</div>
        </template>
      </v-data-table-server>
    </v-card>

    <v-dialog v-model="editorOpen" max-width="1100" scrollable persistent>
      <v-card rounded="xl">
        <v-card-title class="d-flex align-center justify-space-between">
          <span class="text-h6 font-weight-bold">{{ editorTitle }}</span>
          <v-btn icon="mdi-close" variant="text" :disabled="saving" @click="closeEditor" />
        </v-card-title>
        <v-divider />

        <v-card-text v-if="editorLoading" class="py-10 text-center">
          <v-progress-circular indeterminate color="primary" />
          <div class="mt-3">Memuat laporan...</div>
        </v-card-text>

        <v-card-text v-else class="pa-5">
          <v-alert v-if="formError" type="error" variant="tonal" class="mb-4">{{ formError }}</v-alert>

          <v-row>
            <v-col cols="12" md="6">
              <v-autocomplete
                v-model="form.child_id"
                v-model:search="childSearch"
                :items="children"
                item-title="display_name"
                item-value="id"
                label="Anak"
                variant="outlined"
                :readonly="!editable"
                :loading="childrenLoading"
                :rules="[requiredRule]"
                @update:menu="onChildMenu"
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-autocomplete
                v-model="form.assessor_id"
                :items="assessors"
                item-title="display_name"
                item-value="id"
                label="Asesor (Therapist)"
                variant="outlined"
                :readonly="!editable"
                :loading="assessorsLoading"
                :rules="[requiredRule]"
              />
            </v-col>
            <v-col cols="12" md="4">
              <v-text-field v-model="form.assessment_date" type="date" label="Tanggal Asesmen" variant="outlined" :readonly="!editable" :rules="[requiredRule]" />
            </v-col>
            <v-col cols="12" md="8">
              <v-text-field v-model="form.assessment_type" label="Jenis Asesmen" variant="outlined" :readonly="!editable" :rules="[requiredRule]" />
            </v-col>
          </v-row>

          <div class="text-h6 font-weight-bold mb-4">Isi Laporan</div>
          <div v-for="section in reportSections" :key="section.key" class="mb-5">
            <div class="text-subtitle-1 font-weight-bold mb-2">{{ section.label }}</div>
            <AssessmentRichTextEditor
              v-model="form[section.key]"
              :label="section.label"
              :disabled="!editable"
              :placeholder="`Tulis ${section.label.toLowerCase()}...`"
            />
          </div>

          <v-alert v-if="form.status === 'published'" type="success" variant="tonal">
            Laporan sudah dipublish dan terkunci. Orang tua tidak bisa melihat atau mengunduh laporan ini.
          </v-alert>
        </v-card-text>

        <v-divider />
        <v-card-actions class="pa-4 flex-wrap">
          <v-spacer />
          <v-btn variant="text" :disabled="saving" @click="closeEditor">Tutup</v-btn>
          <v-btn variant="outlined" prepend-icon="mdi-file-pdf-box" :loading="previewLoading" @click="previewPdf()">Preview PDF</v-btn>
          <v-btn
            variant="outlined"
            prepend-icon="mdi-download"
            :loading="downloadLoading"
            :disabled="saving"
            @click="downloadPdf()"
          >
            Download PDF
          </v-btn>
          <v-btn v-if="editable" color="primary" prepend-icon="mdi-content-save-outline" :loading="saving" @click="saveDraft">Simpan Draft</v-btn>
          <v-btn
            v-if="editable && reportId"
            color="success"
            prepend-icon="mdi-publish"
            :disabled="saving"
            @click="publishReport({ id: reportId, status: 'draft', created_by: form.created_by })"
          >
            Publish
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="pdfDialog" max-width="1100" height="90vh">
      <v-card class="pdf-preview-card" rounded="lg">
        <v-card-title class="d-flex justify-space-between align-center">
          <span class="text-h6">Preview PDF</span>
          <v-btn icon="mdi-close" variant="text" @click="closePdfPreview" />
        </v-card-title>
        <v-divider />
        <iframe v-if="pdfPreviewUrl" :src="pdfPreviewUrl" title="Assessment report PDF preview" class="pdf-preview-frame" />
      </v-card>
    </v-dialog>

    <v-snackbar v-model="snackbar" :color="snackbarColor" timeout="3500" location="top end">{{ snackbarText }}</v-snackbar>
  </v-container>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import api from '@/services/api'
import { useAuthStore } from '@/stores/auth'
import AssessmentRichTextEditor from '@/components/AssessmentRichTextEditor.vue'

const authStore = useAuthStore()
const reports = ref([])
const totalItems = ref(0)
const itemsPerPage = ref(10)
const page = ref(1)
const loading = ref(false)
const search = ref('')
const statusFilter = ref(null)
const editorOpen = ref(false)
const editorLoading = ref(false)
const saving = ref(false)
const previewLoading = ref(false)
const downloadLoading = ref(false)
const formError = ref('')
const reportId = ref(null)
const editorMode = ref('create')
const children = ref([])
const childSearch = ref('')
const childrenLoading = ref(false)
const assessors = ref([])
const assessorsLoading = ref(false)
const pdfDialog = ref(false)
const pdfPreviewUrl = ref('')
const snackbar = ref(false)
const snackbarText = ref('')
const snackbarColor = ref('success')
let childSearchTimer

const blankForm = () => ({
  child_id: null,
  assessor_id: null,
  assessment_date: new Date().toLocaleDateString('en-CA'),
  assessment_type: '',
  objective: '',
  findings: '',
  strengths: '',
  support_areas: '',
  conclusion: '',
  recommendations: '',
  status: 'draft',
  created_by: null,
})

const form = reactive(blankForm())
const reportSections = [
  { key: 'objective', label: 'Tujuan Asesmen' },
  { key: 'findings', label: 'Hasil Asesmen' },
  { key: 'strengths', label: 'Kekuatan Anak' },
  { key: 'support_areas', label: 'Area yang Membutuhkan Dukungan' },
  { key: 'conclusion', label: 'Kesimpulan' },
  { key: 'recommendations', label: 'Rekomendasi' },
]
const headers = [
  { title: 'Tanggal Asesmen', key: 'assessment_date', sortable: false },
  { title: 'Nama Anak', key: 'child', sortable: false },
  { title: 'Jenis Asesmen', key: 'assessment_type', sortable: false },
  { title: 'Asesor', key: 'assessor', sortable: false },
  { title: 'Dibuat Oleh', key: 'creator', sortable: false },
  { title: 'Status', key: 'status', sortable: false },
  { title: 'Action', key: 'actions', sortable: false, align: 'end' },
]
const statusOptions = [
  { title: 'Semua Status', value: null },
  { title: 'Draft', value: 'draft' },
  { title: 'Published', value: 'published' },
]
const requiredRule = (value) => Boolean(value) || 'Wajib diisi.'
const currentUserId = computed(() => Number(authStore.user?.id || 0))
const editorTitle = computed(() => editorMode.value === 'create' ? 'Buat Assessment Report' : editorMode.value === 'edit' ? 'Edit Draft Assessment Report' : 'Assessment Report')
const editable = computed(() => editorMode.value !== 'view' && form.status === 'draft' && (!form.created_by || Number(form.created_by) === currentUserId.value))

watch([search, statusFilter], () => {
  page.value = 1
  fetchReports()
})

const notify = (message, color = 'success') => {
  snackbarText.value = message
  snackbarColor.value = color
  snackbar.value = true
}

const fetchReports = async (options = {}) => {
  if (options.page) page.value = options.page
  if (options.itemsPerPage) itemsPerPage.value = options.itemsPerPage
  loading.value = true
  try {
    const response = await api.get('/assessment-reports', {
      params: {
        page: page.value,
        per_page: itemsPerPage.value,
        search: search.value || undefined,
        status: statusFilter.value || undefined,
      },
    })
    reports.value = response.data.data || []
    totalItems.value = response.data.total || 0
  } catch (error) {
    notify(error.response?.data?.message || 'Gagal memuat laporan asesmen.', 'error')
  } finally {
    loading.value = false
  }
}

const fetchChildren = async (term = '') => {
  childrenLoading.value = true
  try {
    const response = await api.get('/assessment-reports/children', { params: { search: term || undefined, per_page: 50 } })
    const incoming = (response.data.data || []).map((child) => ({
      ...child,
      display_name: `${child.name} — ${child.id_number || 'ID belum diisi'}`,
    }))
    children.value = [...new Map([...children.value, ...incoming].map((child) => [child.id, child])).values()]
  } catch (error) {
    formError.value = error.response?.data?.message || 'Gagal memuat data anak.'
  } finally {
    childrenLoading.value = false
  }
}

const onChildMenu = (open) => {
  if (open && !children.value.length) fetchChildren()
}

watch(childSearch, (value) => {
  clearTimeout(childSearchTimer)
  childSearchTimer = setTimeout(() => fetchChildren(value?.trim() || ''), 250)
})

const fetchAssessors = async () => {
  assessorsLoading.value = true
  try {
    const response = await api.get('/assessment-reports/assessors')
    assessors.value = (response.data.data || []).map((staff) => ({
      ...staff,
      display_name: staff.status_id === 2 ? `${staff.name} (Inactive)` : staff.name,
    }))
  } catch (error) {
    formError.value = error.response?.data?.message || 'Gagal memuat daftar therapist.'
  } finally {
    assessorsLoading.value = false
  }
}

const fillForm = (source = {}) => {
  Object.assign(form, blankForm(), source, {
    assessment_date: String(source.assessment_date || blankForm().assessment_date).slice(0, 10),
    objective: source.objective || '',
    findings: source.findings || '',
    strengths: source.strengths || '',
    support_areas: source.support_areas || '',
    conclusion: source.conclusion || '',
    recommendations: source.recommendations || '',
  })
}

const openCreate = async () => {
  editorMode.value = 'create'
  reportId.value = null
  formError.value = ''
  fillForm()
  editorOpen.value = true
  await Promise.all([fetchChildren(), fetchAssessors()])
}

const fetchReport = async (id) => {
  editorLoading.value = true
  try {
    const response = await api.get(`/assessment-reports/${id}`)
    const data = response.data.data
    reportId.value = data.id
    fillForm(data)
    const snapshot = data.child_snapshot
    if (data.child_id && snapshot?.name && !children.value.some((child) => Number(child.id) === Number(data.child_id))) {
      children.value.push({ id: data.child_id, name: snapshot.name })
    }
    await fetchAssessors()
  } catch (error) {
    notify(error.response?.data?.message || 'Gagal membuka laporan.', 'error')
    editorOpen.value = false
  } finally {
    editorLoading.value = false
  }
}

const openView = async (item) => {
  editorMode.value = 'view'
  formError.value = ''
  editorOpen.value = true
  await fetchReport(item.id)
}

const openEdit = async (item) => {
  editorMode.value = 'edit'
  formError.value = ''
  editorOpen.value = true
  await Promise.all([fetchChildren(), fetchReport(item.id)])
}

const isOwner = (item) => Number(item.created_by) === currentUserId.value

const payload = () => ({
  child_id: form.child_id,
  assessor_id: form.assessor_id,
  assessment_date: form.assessment_date,
  assessment_type: form.assessment_type,
  ...Object.fromEntries(reportSections.map(({ key }) => [key, form[key] || ''])),
})

const saveDraft = async ({ silent = false } = {}) => {
  if (!form.child_id || !form.assessor_id || !form.assessment_date || !form.assessment_type?.trim()) {
    formError.value = 'Pilih anak, asesor, tanggal asesmen, dan isi jenis asesmen terlebih dahulu.'
    return false
  }

  saving.value = true
  formError.value = ''
  try {
    const response = reportId.value
      ? await api.put(`/assessment-reports/${reportId.value}`, payload())
      : await api.post('/assessment-reports', payload())
    reportId.value = response.data.data.id
    form.created_by = response.data.data.created_by
    form.status = response.data.data.status
    editorMode.value = 'edit'
    await fetchReports()
    if (!silent) notify('Draft laporan berhasil disimpan.')
    return true
  } catch (error) {
    const errors = error.response?.data?.errors
    formError.value = Object.values(errors || {}).flat().join(' ') || error.response?.data?.message || 'Gagal menyimpan draft.'
    return false
  } finally {
    saving.value = false
  }
}

const publishReport = async (item) => {
  const id = item.id || reportId.value
  if (!id) return
  if (!window.confirm('Publish laporan ini? Setelah publish, laporan tidak bisa diedit atau dikembalikan menjadi draft.')) return

  if (editorOpen.value && editable.value) {
    const saved = await saveDraft({ silent: true })
    if (!saved) return
  }

  try {
    await api.post(`/assessment-reports/${id}/publish`)
    if (reportId.value === id) form.status = 'published'
    editorMode.value = editorOpen.value ? 'view' : editorMode.value
    await fetchReports()
    notify('Laporan berhasil dipublish dan dikunci.')
  } catch (error) {
    const errors = error.response?.data?.errors
    notify(Object.values(errors || {}).flat().join(' ') || error.response?.data?.message || 'Gagal publish laporan.', 'error')
  }
}

const deleteReport = async (item) => {
  if (!window.confirm(`Hapus permanen laporan untuk ${item.child_snapshot?.name || 'anak ini'}? Tindakan ini tidak bisa dibatalkan.`)) return
  try {
    await api.delete(`/assessment-reports/${item.id}`)
    if (Number(reportId.value) === Number(item.id)) closeEditor()
    await fetchReports()
    notify('Laporan berhasil dihapus permanen.')
  } catch (error) {
    notify(error.response?.data?.message || 'Gagal menghapus laporan.', 'error')
  }
}

const resolvePdfTargetId = async (id) => {
  let targetId = id || reportId.value

  if (editorOpen.value && editable.value) {
    const saved = await saveDraft({ silent: true })
    if (!saved) return null
    targetId = reportId.value
  }

  return targetId || null
}

const previewPdf = async (id) => {
  const targetId = await resolvePdfTargetId(id)
  if (!targetId) return

  previewLoading.value = true
  try {
    const response = await api.get(`/assessment-reports/${targetId}/pdf`, { responseType: 'blob' })
    closePdfPreview()
    pdfPreviewUrl.value = URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }))
    pdfDialog.value = true
  } catch (error) {
    notify(error.response?.data?.message || 'Gagal membuat preview PDF.', 'error')
  } finally {
    previewLoading.value = false
  }
}

const downloadPdf = async (id) => {
  const targetId = await resolvePdfTargetId(id)
  if (!targetId) return

  downloadLoading.value = true
  let downloadUrl
  try {
    const response = await api.get(`/assessment-reports/${targetId}/pdf`, { responseType: 'blob' })
    const pdfBlob = new Blob([response.data], { type: 'application/pdf' })
    downloadUrl = URL.createObjectURL(pdfBlob)

    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = `assessment-report-${targetId}.pdf`
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    link.remove()

    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 60_000)
    notify('PDF mulai diunduh. Buka file dari daftar unduhan perangkat.')
  } catch (error) {
    if (downloadUrl) URL.revokeObjectURL(downloadUrl)
    notify(error.response?.data?.message || 'Gagal mengunduh PDF.', 'error')
  } finally {
    downloadLoading.value = false
  }
}

const closePdfPreview = () => {
  pdfDialog.value = false
  if (pdfPreviewUrl.value) URL.revokeObjectURL(pdfPreviewUrl.value)
  pdfPreviewUrl.value = ''
}

const closeEditor = () => {
  if (saving.value) return
  editorOpen.value = false
  formError.value = ''
}

const formatDate = (value) => {
  if (!value) return '-'
  return new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
  })
}

onMounted(fetchReports)
onBeforeUnmount(() => {
  clearTimeout(childSearchTimer)
  closePdfPreview()
})
</script>

<style scoped>
.pdf-preview-card { height: 88vh; display: flex; flex-direction: column; }
.pdf-preview-frame { width: 100%; flex: 1; border: 0; }
</style>
