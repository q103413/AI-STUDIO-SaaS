<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { marked } from 'marked'
import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import python from 'highlight.js/lib/languages/python'
import go from 'highlight.js/lib/languages/go'
import bash from 'highlight.js/lib/languages/bash'
import json from 'highlight.js/lib/languages/json'

import 'highlight.js/styles/github-dark.css'

hljs.registerLanguage('javascript', javascript)
hljs.registerLanguage('typescript', typescript)
hljs.registerLanguage('python', python)
hljs.registerLanguage('go', go)
hljs.registerLanguage('bash', bash)
hljs.registerLanguage('json', json)

marked.setOptions({ gfm: true, breaks: true })

const props = defineProps<{ content: string }>()
const containerRef = ref<HTMLDivElement | null>(null)

const html = computed(() => marked.parse(props.content || '') as string)

watch(
  html,
  async () => {
    await nextTick()
    containerRef.value?.querySelectorAll<HTMLElement>('pre code').forEach((el) => {
      if (!el.classList.contains('hljs')) {
        try {
          hljs.highlightElement(el)
        } catch {
          /* 不识别语言时忽略 */
        }
      }
    })
  },
  { immediate: true },
)
</script>

<template>
  <div ref="containerRef" class="markdown-body text-[13px] leading-relaxed text-txt" v-html="html"></div>
</template>

<style>
.markdown-body {
  word-break: break-word;
}
.markdown-body h1,
.markdown-body h2,
.markdown-body h3 {
  color: var(--txt);
  font-weight: 700;
  margin: 0.9em 0 0.45em;
  line-height: 1.3;
}
.markdown-body h1 {
  font-size: 1.25em;
}
.markdown-body h2 {
  font-size: 1.1em;
}
.markdown-body h3 {
  font-size: 1em;
}
.markdown-body p {
  margin: 0.5em 0;
}
.markdown-body ul,
.markdown-body ol {
  padding-left: 1.4em;
  margin: 0.5em 0;
}
.markdown-body li {
  margin: 0.25em 0;
}
.markdown-body blockquote {
  border-left: 3px solid rgba(139, 92, 246, 0.6);
  background: rgba(139, 92, 246, 0.08);
  padding: 0.5em 0.9em;
  margin: 0.6em 0;
  border-radius: 0 8px 8px 0;
}
.markdown-body code {
  font-family: 'JetBrains Mono', Consolas, 'Courier New', monospace;
  font-size: 0.86em;
}
.markdown-body :not(pre) > code {
  background: rgba(148, 163, 184, 0.15);
  color: #e2e8f0;
  padding: 0.12em 0.4em;
  border-radius: 5px;
}
.markdown-body pre {
  background: #0d1117;
  border: 1px solid rgba(148, 163, 184, 0.15);
  border-radius: 10px;
  padding: 0.8em 1em;
  overflow-x: auto;
  margin: 0.6em 0;
}
.markdown-body pre code {
  background: transparent;
  padding: 0;
  color: #c9d1d9;
}
.markdown-body table {
  border-collapse: collapse;
  margin: 0.6em 0;
  width: 100%;
  font-size: 0.92em;
}
.markdown-body th,
.markdown-body td {
  border: 1px solid rgba(148, 163, 184, 0.2);
  padding: 0.4em 0.6em;
  text-align: left;
}
.markdown-body th {
  background: rgba(148, 163, 184, 0.08);
  font-weight: 600;
}
.markdown-body a {
  color: var(--brand-soft, #a78bfa);
  text-decoration: underline;
}
</style>
