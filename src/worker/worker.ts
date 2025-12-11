/// <reference lib="webworker" />
import {filterImage} from "@/utils/filter-image";

self.onmessage = (event: MessageEvent<ArrayBuffer>) => {
    const buffer = event.data
    const result = filterImage(buffer)
    self.postMessage(result, [result])
}
