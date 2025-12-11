export function filterImage(buffer: ArrayBuffer): ArrayBuffer {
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
}
