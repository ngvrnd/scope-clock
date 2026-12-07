import XCTest

final class DisplayTests: XCTestCase {
    func testSwitchDisplaysAndRotate() {
        continueAfterFailure = false
        let app = XCUIApplication()
        XCUIDevice.shared.orientation = .portrait
        app.launch()
        defer { XCUIDevice.shared.orientation = .portrait }

        // WebKit can expose aria-pressed controls as toggle buttons on newer iOS releases.
        func control(_ label: String) -> XCUIElement {
            app.descendants(matching: .any)
                .matching(NSPredicate(format: "label == %@ OR identifier == %@", label, label)).firstMatch
        }

        let tabs = app.tabBars.firstMatch
        tabs.buttons["Scope Clock"].tap()
        let digital = control("Digital")
        XCTAssertTrue(digital.waitForExistence(timeout: 45), app.debugDescription)
        digital.tap()
        control("Font sheet").tap()

        tabs.buttons["Tek 4006"].tap()
        let iterate = control("Iterate")
        XCTAssertTrue(iterate.waitForExistence(timeout: 45), app.debugDescription)
        iterate.tap()
        control("Run").tap()
        XCTAssertTrue(control("Stop").exists)
        control("Stop").tap()

        tabs.buttons["Lorenz"].tap()
        let pause = control("Pause")
        XCTAssertTrue(pause.waitForExistence(timeout: 45), app.debugDescription)
        pause.tap()
        XCTAssertTrue(control("Resume").exists)
        XCUIDevice.shared.orientation = .landscapeLeft
        let reset = control("Reset view")
        XCTAssertTrue(reset.isHittable)
        reset.tap()
        let screenshot = XCTAttachment(screenshot: app.screenshot())
        screenshot.name = "Lorenz in landscape"
        screenshot.lifetime = .keepAlways
        add(screenshot)

        XCUIDevice.shared.orientation = .portrait
        tabs.buttons["Scope Clock"].tap()
        XCTAssertTrue(digital.waitForExistence(timeout: 45), app.debugDescription)
        XCTAssertTrue(digital.isHittable)
    }
}
