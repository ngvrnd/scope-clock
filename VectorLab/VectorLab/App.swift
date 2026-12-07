import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: "Vector Lab", sessionRole: session.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate, UITabBarControllerDelegate {
    var window: UIWindow?
    private let tabs = UITabBarController()
    private let defaults = UserDefaults.standard

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: windowScene)
        window.overrideUserInterfaceStyle = .dark
        let appearance = UITabBarAppearance()
        appearance.configureWithOpaqueBackground()
        appearance.backgroundColor = UIColor(red: 0.08, green: 0.10, blue: 0.09, alpha: 1)
        tabs.tabBar.standardAppearance = appearance
        tabs.tabBar.scrollEdgeAppearance = appearance
        tabs.tabBar.tintColor = UIColor(red: 0.69, green: 0.95, blue: 0.71, alpha: 1)
        tabs.tabBar.unselectedItemTintColor = .lightGray
        tabs.viewControllers = Instrument.allCases.map { InstrumentController($0) }
        let last = defaults.string(forKey: "selectedDisplay")
        tabs.selectedIndex = Instrument.allCases.firstIndex { $0.rawValue == last } ?? 0
        tabs.delegate = self
        window.rootViewController = tabs
        self.window = window
        window.makeKeyAndVisible()
    }

    func tabBarController(_ tabBarController: UITabBarController, didSelect viewController: UIViewController) {
        guard let controller = viewController as? InstrumentController else { return }
        defaults.set(controller.instrument.rawValue, forKey: "selectedDisplay")
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        (tabs.selectedViewController as? InstrumentController)?.setRunning(true)
    }

    func sceneWillResignActive(_ scene: UIScene) {
        (tabs.selectedViewController as? InstrumentController)?.setRunning(false)
    }
}

enum Instrument: String, CaseIterable {
    case clock = "scope-clock"
    case cobweb = "tek4006-cobweb"
    case lorenz = "lorenz-iris"

    var label: String {
        switch self {
        case .clock: return "Scope Clock"
        case .cobweb: return "Tek 4006"
        case .lorenz: return "Lorenz"
        }
    }

    var symbol: String {
        switch self {
        case .clock: return "clock"
        case .cobweb: return "waveform.path"
        case .lorenz: return "gyroscope"
        }
    }
}

private final class InstrumentBridge: NSObject, WKScriptMessageHandler {
    weak var controller: InstrumentController?

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let payload = message.body as? [String: String],
              let action = payload["action"], let value = payload["value"],
              value.utf8.count < 4096 else { return }
        controller?.receive(action: action, settings: value)
    }
}

final class InstrumentController: UIViewController, WKNavigationDelegate {
    let instrument: Instrument
    private var webView: WKWebView?
    private var running = false
    private var needsReload = false
    private var settingsKey: String { "settings." + instrument.rawValue }

    init(_ instrument: Instrument) {
        self.instrument = instrument
        super.init(nibName: nil, bundle: nil)
        tabBarItem = UITabBarItem(title: instrument.label,
                                  image: UIImage(systemName: instrument.symbol), tag: 0)
    }

    required init?(coder: NSCoder) { fatalError("Use init(_:)") }

    override func viewDidLoad() {
        super.viewDidLoad()
        let color = UIColor(red: 0.07, green: 0.09, blue: 0.08, alpha: 1)
        view.backgroundColor = color
        let configuration = WKWebViewConfiguration()
        let bridge = InstrumentBridge()
        bridge.controller = self
        configuration.userContentController.add(bridge, name: "instrument")

        let web = WKWebView(frame: .zero, configuration: configuration)
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = color
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        let area = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.leadingAnchor.constraint(equalTo: area.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: area.trailingAnchor),
            web.topAnchor.constraint(equalTo: area.topAnchor),
            web.bottomAnchor.constraint(equalTo: area.bottomAnchor)
        ])
        webView = web
        loadInstrument()
    }

    private func loadInstrument() {
        guard let web = webView,
              let file = Bundle.main.url(forResource: instrument.rawValue,
                                         withExtension: "html", subdirectory: "Instruments") else { return }
        let saved = UserDefaults.standard.string(forKey: settingsKey) ?? ""
        let literal = (try? JSONEncoder().encode(saved)).flatMap { String(data: $0, encoding: .utf8) } ?? "\"\""
        let script = "window.vectorInitiallyActive = false; window.vectorSavedSettings = " + literal + ";"
        let scripts = web.configuration.userContentController
        scripts.removeAllUserScripts()
        scripts.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web.loadFileURL(file, allowingReadAccessTo: file.deletingLastPathComponent())
        needsReload = false
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        setRunning(view.window?.windowScene?.activationState == .foregroundActive)
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        setRunning(false)
    }

    func setRunning(_ value: Bool) {
        running = value
        if value && needsReload { loadInstrument() }
        webView?.evaluateJavaScript("if (typeof VectorHost !== 'undefined') VectorHost.setActive(\(value));",
                                    completionHandler: nil)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        setRunning(running)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        needsReload = true
        if running { loadInstrument() }
    }

    fileprivate func receive(action: String, settings: String) {
        guard action == "save" || action == "share" else { return }
        UserDefaults.standard.set(settings, forKey: settingsKey)
        guard action == "share", view.window != nil, presentedViewController == nil else { return }
        var url = URLComponents()
        url.scheme = "https"
        url.host = "ngvrnd.github.io"
        url.path = "/" + instrument.rawValue + "/"
        url.fragment = settings
        guard let link = url.url else { return }
        let sheet = UIActivityViewController(activityItems: [link], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY,
                                                                  width: 1, height: 1)
        present(sheet, animated: true)
    }
}
