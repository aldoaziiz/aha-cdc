import { computed, onBeforeUnmount, ref, watch, type Ref } from 'vue'
import api from '@/services/api'

type LookupRecord = { id: number; name: string; [key: string]: unknown }

export function useRegistrationLookup(endpoint: string, mode: Ref<string>, selected: Ref<number | null>) {
  const search = ref('')
  const results = ref<LookupRecord[]>([])
  const chosen = ref<LookupRecord | null>(null)
  const loading = ref(false)
  const error = ref('')
  const page = ref(0)
  const lastPage = ref(0)
  let generation = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | undefined

  // Keep the selected record available for the label and form autofill.
  const items = computed(() => chosen.value && !results.value.some(item => item.id === chosen.value?.id)
    ? [chosen.value, ...results.value] : results.value)
  const hasMore = computed(() => page.value > 0 && page.value < lastPage.value)

  watch(selected, id => {
    chosen.value = items.value.find(item => item.id === id) ?? null
  }, { flush: 'sync' })

  async function fetchPage(nextPage: number, version = generation) {
    controller?.abort()
    controller = new AbortController()
    loading.value = true
    error.value = ''
    try {
      const response = await api.get(endpoint, {
        params: { search: search.value.trim(), page: nextPage, per_page: 10 },
        signal: controller.signal,
      })
      if (version !== generation) return
      const incoming = response.data.data as LookupRecord[]
      results.value = nextPage === 1 ? incoming : [...new Map(
        [...results.value, ...incoming].map(item => [item.id, item]),
      ).values()]
      page.value = response.data.current_page
      lastPage.value = response.data.last_page
    } catch (cause) {
      if (version !== generation || (cause as { code?: string }).code === 'ERR_CANCELED') return
      error.value = 'Gagal memuat data. Silakan coba lagi.'
    } finally {
      if (version === generation) loading.value = false
    }
  }

  function refresh(delay = 0) {
    clearTimeout(timer)
    generation++
    controller?.abort()
    results.value = []
    page.value = 0
    lastPage.value = 0
    error.value = ''
    loading.value = mode.value === 'existing'
    if (!loading.value) return
    const version = generation
    timer = setTimeout(() => fetchPage(1, version), delay)
  }

  watch(search, () => refresh(350))
  watch(mode, () => {
    search.value = ''
    refresh()
  })

  function loadMore() {
    if (!loading.value && hasMore.value) void fetchPage(page.value + 1)
  }

  function retry() {
    if (!loading.value) void fetchPage(page.value + 1)
  }

  onBeforeUnmount(() => {
    generation++
    clearTimeout(timer)
    controller?.abort()
  })

  return { search, items, loading, error, hasMore, loadMore, retry }
}
