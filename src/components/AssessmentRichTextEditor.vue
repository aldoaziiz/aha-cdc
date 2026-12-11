<template>
  <div class="rich-editor" :class="{ 'rich-editor--disabled': disabled }">
    <div class="rich-editor__toolbar" role="toolbar" :aria-label="`${label} formatting`">
      <v-btn size="small" icon variant="text" title="Bold" :disabled="disabled" @mousedown.prevent @click="format('bold')">
        <v-icon>mdi-format-bold</v-icon>
      </v-btn>
      <v-btn size="small" icon variant="text" title="Italic" :disabled="disabled" @mousedown.prevent @click="format('italic')">
        <v-icon>mdi-format-italic</v-icon>
      </v-btn>
      <v-btn size="small" icon variant="text" title="Underline" :disabled="disabled" @mousedown.prevent @click="format('underline')">
        <v-icon>mdi-format-underline</v-icon>
      </v-btn>
      <v-divider vertical class="mx-1" />
      <v-btn size="small" icon variant="text" title="Bulleted list" :disabled="disabled" @mousedown.prevent @click="format('insertUnorderedList')">
        <v-icon>mdi-format-list-bulleted</v-icon>
      </v-btn>
      <v-btn size="small" icon variant="text" title="Numbered list" :disabled="disabled" @mousedown.prevent @click="format('insertOrderedList')">
        <v-icon>mdi-format-list-numbered</v-icon>
      </v-btn>
      <v-divider vertical class="mx-1" />
      <v-btn size="small" variant="text" :disabled="disabled" @mousedown.prevent @click="format('formatBlock', 'h3')">Subjudul</v-btn>
      <v-btn size="small" variant="text" :disabled="disabled" @mousedown.prevent @click="format('formatBlock', 'p')">Paragraf</v-btn>
    </div>

    <div
      ref="editor"
      class="rich-editor__content"
      :class="{ 'rich-editor__content--empty': !modelValue }"
      :contenteditable="!disabled"
      role="textbox"
      aria-multiline="true"
      :aria-label="label"
      :data-placeholder="placeholder"
      @input="emitContent"
      @paste="pastePlainText"
    ></div>
  </div>
</template>

<script setup>
import { nextTick, onMounted, ref, watch } from 'vue'

const props = defineProps({
  modelValue: { type: String, default: '' },
  label: { type: String, required: true },
  placeholder: { type: String, default: 'Tulis isi bagian ini...' },
  disabled: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue'])
const editor = ref(null)

const syncEditor = async (value) => {
  await nextTick()
  if (editor.value && editor.value.innerHTML !== (value || '')) {
    editor.value.innerHTML = value || ''
  }
}

onMounted(() => syncEditor(props.modelValue))
watch(() => props.modelValue, syncEditor)

const emitContent = () => {
  emit('update:modelValue', editor.value?.innerHTML || '')
}

const format = (command, value = null) => {
  editor.value?.focus()
  document.execCommand(command, false, value)
  emitContent()
}

const pastePlainText = (event) => {
  if (props.disabled) return
  event.preventDefault()
  const text = event.clipboardData?.getData('text/plain') || ''
  document.execCommand('insertText', false, text)
  emitContent()
}
</script>

<style scoped>
.rich-editor {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px;
  overflow: hidden;
}

.rich-editor--disabled {
  background: rgb(var(--v-theme-surface-light));
}

.rich-editor__toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  padding: 4px 8px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgba(var(--v-theme-surface-variant), 0.35);
}

.rich-editor__content {
  min-height: 150px;
  padding: 12px;
  outline: none;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.rich-editor__content--empty::before {
  content: attr(data-placeholder);
  color: rgba(var(--v-theme-on-surface), 0.55);
  pointer-events: none;
}

.rich-editor__content :deep(p) { margin: 0 0 8px; }
.rich-editor__content :deep(ul),
.rich-editor__content :deep(ol) { padding-left: 24px; margin: 6px 0 10px; }
.rich-editor__content :deep(h3) { margin: 12px 0 4px; font-size: 1rem; }
</style>
