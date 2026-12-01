import Foundation
// prints "<path> true|false" for NSURLIsExcludedFromBackupKey on each argument
for p in CommandLine.arguments.dropFirst() {
    let v = try? URL(fileURLWithPath: p).resourceValues(forKeys: [.isExcludedFromBackupKey])
    print(p, v?.isExcludedFromBackup ?? false)
}
