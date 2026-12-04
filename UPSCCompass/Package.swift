// swift-tools-version:5.10
import PackageDescription

let package = Package(
    name: "UPSCCompass",
    defaultLocalization: "en",
    platforms: [.macOS(.v14)],
    products: [
        .executable(name: "UPSCCompass", targets: ["UPSCCompass"])
    ],
    targets: [
        .executableTarget(
            name: "UPSCCompass",
            path: "Sources/UPSCCompass",
            resources: [.copy("Resources/Content")]
        ),
        .testTarget(
            name: "UPSCCompassTests",
            dependencies: ["UPSCCompass"],
            path: "Tests/UPSCCompassTests"
        ),
    ]
)
