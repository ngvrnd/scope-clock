import XCTest

final class DisplayTests: XCTestCase {
    func testSwitchDisplaysAndRotate() {
        continueAfterFailure = false
        let app = XCUIApplication()
        XCUIDevice.shared.orientation = .portrait
        app.launch()
        defer { XCUIDevice.shared.orientation = .portrait }

        let tabs = app.tabBars.firstMatch
        tabs.buttons["Scope Clock"].tap()
        let digital = app.webViews.buttons["Digital"]
        XCTAssertTrue(digital.waitForExistence(timeout: 15))
        digital.tap()
        app.webViews.buttons["Font sheet"].tap()

        tabs.buttons["Tek 4006"].tap()
        let iterate = app.webViews.buttons["Iterate"]
        XCTAssertTrue(iterate.waitForExistence(timeout: 15))
        iterate.tap()
        app.webViews.buttons["Run"].tap()
        XCTAssertTrue(app.webViews.buttons["Stop"].exists)
        app.webViews.buttons["Stop"].tap()

        tabs.buttons["Lorenz"].tap()
        let pause = app.webViews.buttons["Pause"]
        XCTAssertTrue(pause.waitForExistence(timeout: 15))
        pause.tap()
        XCTAssertTrue(app.webViews.buttons["Resume"].exists)
        XCUIDevice.shared.orientation = .landscapeLeft
        let reset = app.webViews.buttons["Reset view"]
        XCTAssertTrue(reset.isHittable)
        reset.tap()
        let screenshot = XCTAttachment(screenshot: app.screenshot())
        screenshot.name = "Lorenz in landscape"
        screenshot.lifetime = .keepAlways
        add(screenshot)

        XCUIDevice.shared.orientation = .portrait
        tabs.buttons["Scope Clock"].tap()
        XCTAssertTrue(digital.waitForExistence(timeout: 15))
        XCTAssertTrue(digital.isHittable)
    }
}
