import UIKit
import Capacitor

// Capacitor 9: App.swift (SwiftUI) is the entry point and owns the window; see SceneDelegate.swift.
class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        excludeFromBackup()
        clearPickedFiles()
        return true
    }

    // Health data must not reach iCloud (or Finder) backups, like Android's backup rules. The JSON
    // state file (Filesystem Directory.Data = Documents) and the WebView's localStorage/IndexedDB
    // (Library/WebKit) both live under these two folders. Export backup in Settings moves data.
    private func excludeFromBackup() {
        let fm = FileManager.default
        for dir in [FileManager.SearchPathDirectory.documentDirectory, .libraryDirectory] {
            guard var url = fm.urls(for: dir, in: .userDomainMask).first else { continue }
            var v = URLResourceValues()
            v.isExcludedFromBackup = true
            try? url.setResourceValues(v)
        }
    }

    // Photos picked or taken through <input type=file> are copied into tmp/ by WebKit and never
    // removed; a lab report photo carries name, birth date and results. The bytes are in memory
    // once read, so nothing in tmp/ is needed after a relaunch.
    private func clearPickedFiles() {
        let fm = FileManager.default
        let tmp = fm.temporaryDirectory
        for f in (try? fm.contentsOfDirectory(at: tmp, includingPropertiesForKeys: nil)) ?? [] {
            try? fm.removeItem(at: f)
        }
    }

    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: connectingSceneSession.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }

    func application(
        _ application: UIApplication,
        supportedInterfaceOrientationsFor window: UIWindow?
    ) -> UIInterfaceOrientationMask {
        ApplicationDelegateProxy.shared.application(application, supportedInterfaceOrientationsFor: window)
    }
}
