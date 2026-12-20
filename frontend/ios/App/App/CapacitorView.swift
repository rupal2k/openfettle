import SwiftUI
import Capacitor

// MainViewController (NativePlugins.swift) registers the app's own plugins: PrivacyScreen, WindDown, Vibrate.
public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        MainViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
