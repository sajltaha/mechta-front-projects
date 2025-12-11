<script setup lang="ts">
import {onUnmounted, ref} from 'vue'
import {useWebWorkerFn} from '@vueuse/core'
import {filterImage} from "@/utils/filter-image";

const input = ref<HTMLInputElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const counter = ref(0)
const postData = ref<any>('Пусто')

const {workerFn, workerStatus, workerTerminate} = useWebWorkerFn(
    (buffer: ArrayBuffer) => {
      const PASSES = 10
      const INNER_LOOPS = 60

      console.time('heavy-grayscale-worker')

      const data = new Uint8ClampedArray(buffer)

      for (let pass = 0; pass < PASSES; pass++) {
        console.log(`Pass ${pass + 1}/${PASSES}`)

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]

          let tmp = r * 0.299 + g * 0.587 + b * 0.114

          for (let k = 0; k < INNER_LOOPS; k++) {
            tmp = Math.sqrt(tmp * tmp + k)
            tmp = tmp / (1 + Math.abs(Math.sin(tmp)))
          }

          let finalGray = Math.max(0, Math.min(255, tmp))

          data[i] = finalGray
          data[i + 1] = finalGray
          data[i + 2] = finalGray
        }
      }

      console.timeEnd('heavy-grayscale-worker')

      return buffer
    },
)

const worker = new Worker(
    new URL('@/worker/worker.ts', import.meta.url),
    { type: 'module' },
)

function runClassicWorker(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    worker.onmessage = (event: MessageEvent<ArrayBuffer>) => {
      resolve(event.data)
    }
    worker.onerror = (err) => reject(err)
    worker.postMessage(buffer, [buffer])
  })
}

function handleSelectFile(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  const url = URL.createObjectURL(file)
  const img = new Image()

  img.onload = () => {
    const cvs = canvas.value
    const ctx = cvs.getContext('2d')

    cvs.width = img.naturalWidth
    cvs.height = img.naturalHeight

    ctx.clearRect(0, 0, cvs.width, cvs.height)
    ctx.drawImage(img, 0, 0)

    URL.revokeObjectURL(url)
  }
  img.src = url
}

async function handleSetFilter(mode: 'worker' | 'classic' | 'raw') {
  const cvs = canvas.value
  const ctx = cvs.getContext('2d')

  const {width, height} = cvs
  const imageData = ctx.getImageData(0, 0, width, height)

  // берём ArrayBuffer, чтобы отдать его как transferable
  const buffer = imageData.data.buffer

  try {
    let resultBuffer: ArrayBuffer
    if (mode === 'raw') resultBuffer = filterImage(buffer)
    else if (mode === 'worker') resultBuffer = await workerFn(buffer)
    else resultBuffer = await runClassicWorker(buffer)

    // собираем обратно картинку
    const resultArray = new Uint8ClampedArray(resultBuffer)
    const newImageData = new ImageData(resultArray, width, height)
    ctx.putImageData(newImageData, 0, 0)
  } catch (e) {
    console.error(e)
  }
}

async function handleMakeRequest() {
  try {
    counter.value++
    const data = await fetch(`https://jsonplaceholder.typicode.com/posts/${counter.value}`)
    postData.value = await data.json()
  }
  catch (e) {
    console.error(e)
  }
}

// конкретно в моем случае не нужен
onUnmounted(() => {
  workerTerminate()
  worker.terminate()
})
</script>

<template>
  <div class="w-full flex flex-col items-center gap-4 mb-4">
    <div class="flex gap-4">
      <button
          class="border-1 mt-2 py-1 px-2 rounded-xl cursor-pointer"
          @click="input?.click()"
      >
        Выбрать файл
      </button>
      <button
          class="border-1 mt-2 py-1 px-2 rounded-xl cursor-pointer"
          :disabled="workerStatus === 'RUNNING'"
          @click="() => handleSetFilter('worker')"
      >
        Применить фильтр (useWebWorkerFn)
      </button>
      <button
          class="border-1 mt-2 py-1 px-2 rounded-xl cursor-pointer"
          :disabled="workerStatus === 'RUNNING'"
          @click="() => handleSetFilter('raw')"
      >
        Применить фильтр (raw)
      </button>
      <button
          class="border-1 mt-2 py-1 px-2 rounded-xl cursor-pointer"
          :disabled="workerStatus === 'RUNNING'"
          @click="() => handleSetFilter('classic')"
      >
        Применить фильтр (классический)
      </button>
    </div>

    <p>{{ workerStatus }}</p>

    <p v-if="workerStatus === 'RUNNING'">
      Фильтр применяется, жёстко грузим CPU
    </p>

    <div class="flex gap-10">
      <canvas
          ref="canvas"
          class="border-1 max-w-full"
      ></canvas>

      <div class="flex flex-col items-center gap-2">
        {{counter}}
        <button
            class="border-1 mt-2 py-1 px-2 rounded-xl cursor-pointer"
            @click="counter++"
        >
          Счетчик +1
        </button>
      </div>

      <div class="flex flex-col items-center gap-2">
        <div class="max-w-[300px]">
          {{postData}}
        </div>
        <button
            class="border-1 mt-2 py-1 px-2 rounded-xl cursor-pointer"
            @click="handleMakeRequest"
        >
          Посты
        </button>
      </div>
    </div>


  </div>

  <input
      ref="input"
      accept=".jpeg,.png,.jpg"
      class="hidden"
      type="file"
      @change="handleSelectFile($event)"
  />
</template>
