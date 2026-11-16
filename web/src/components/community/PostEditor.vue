<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage, type UploadFile, type UploadUserFile } from 'element-plus'
import { useCommunityStore } from '@/stores/community'

const emit = defineEmits<{ (event: 'created'): void }>()
const visible = defineModel<boolean>({ required: true })
const community = useCommunityStore()

const submitting = ref(false)
const title = ref('')
const content = ref('')
const tagInput = ref('')
const tags = ref<string[]>([])
const files = ref<UploadUserFile[]>([])

const canSubmit = computed(() => title.value.trim().length > 0 && content.value.trim().length > 0)

function addTag() {
  const value = tagInput.value.trim()
  if (!value) return

  if (tags.value.length >= 5) {
    ElMessage.warning('最多添加 5 个标签')
    return
  }
  if (tags.value.includes(value)) {
    ElMessage.warning('标签已存在')
    return
  }

  tags.value.push(value.slice(0, 12))
  tagInput.value = ''
}

function removeTag(tag: string) {
  tags.value = tags.value.filter((item) => item !== tag)
}

function onChange(_file: UploadFile, fileList: UploadFile[]) {
  files.value = fileList.slice(-6)
}

async function submit() {
  if (!canSubmit.value) {
    ElMessage.warning('请填写标题和正文')
    return
  }

  const form = new FormData()
  form.append('title', title.value.trim())
  form.append('content', content.value.trim())
  form.append('tags', JSON.stringify(tags.value))
  files.value.forEach((file) => {
    if (file.raw) form.append('images', file.raw)
  })

  submitting.value = true
  try {
    const result = await community.createPost(form)
    ElMessage[result.status === 'published' ? 'success' : 'warning'](result.message)
    visible.value = false
    title.value = ''
    content.value = ''
    tags.value = []
    files.value = []
    emit('created')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-dialog v-model="visible" title="发布帖子" width="620px" destroy-on-close>
    <el-form label-position="top">
      <el-form-item label="标题">
        <el-input v-model="title" maxlength="50" show-word-limit placeholder="一句话概括你的分享" />
      </el-form-item>

      <el-form-item label="正文">
        <el-input v-model="content" type="textarea" :rows="5" maxlength="500" show-word-limit placeholder="记录你的健康日常" />
      </el-form-item>

      <el-form-item label="标签">
        <div class="tag-row">
          <el-tag v-for="tag in tags" :key="tag" closable @close="removeTag(tag)">{{ tag }}</el-tag>
          <el-input
            v-model="tagInput"
            class="tag-input"
            maxlength="12"
            placeholder="输入标签后回车"
            @keyup.enter="addTag"
          />
        </div>
      </el-form-item>

      <el-form-item label="图片（最多 6 张，可选）">
        <el-upload
          v-model:file-list="files"
          list-type="picture-card"
          accept="image/*"
          :auto-upload="false"
          :limit="6"
          :on-change="onChange"
        >
          <span class="upload-plus">+</span>
        </el-upload>
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" :disabled="!canSubmit" @click="submit">发布</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.tag-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.tag-input {
  width: 150px;
}

.upload-plus {
  font-size: 24px;
  color: #b3aa9f;
}
</style>
