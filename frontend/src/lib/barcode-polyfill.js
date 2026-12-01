// The barcode scanner (nutrition-sheets.jsx) uses BarcodeDetector, which Chrome on Android has and
// iOS's WebView doesn't. This ponyfill decodes with zxing-wasm; the .wasm ships inside the app
// instead of the package's default CDN, so scanning works offline and contacts no third party.
import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

prepareZXingModule({ overrides: { locateFile: (path, prefix) => path.endsWith('.wasm') ? wasmUrl : prefix + path } })
window.BarcodeDetector = BarcodeDetector
