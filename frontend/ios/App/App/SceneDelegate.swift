import UIKit

// SwiftUI owns the window. No scene(_:openURLContexts:) here: it would take URL delivery away from
// App.swift's .onOpenURL.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    // PrivacyScreenPlugin: hide the screen from the app-switcher snapshot while a sensitive
    // screen is open (Android FLAG_SECURE).
    private var cover: UIView?

    func sceneWillResignActive(_ scene: UIScene) {
        guard PrivacyScreenPlugin.on, cover == nil,
              let w = (scene as? UIWindowScene)?.windows.first(where: { $0.isKeyWindow }) ?? (scene as? UIWindowScene)?.windows.first else { return }
        let v = UIView(frame: w.bounds)
        v.backgroundColor = UIColor(red: 0x0c / 255, green: 0x0e / 255, blue: 0x12 / 255, alpha: 1)
        v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        w.addSubview(v)
        cover = v
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        cover?.removeFromSuperview()
        cover = nil
    }
}
