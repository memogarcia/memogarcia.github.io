#!/bin/sh
# Run from the study directory on a Mac with a booted iOS 27 simulator.
set -eu
: "${BRIEF_WORKSPACE:?Set BRIEF_WORKSPACE to the prepared Brief workspace}"
: "${SIMULATOR_ID:?Set SIMULATOR_ID to the dedicated simulator ID}"
: "${E2B_DIR:?Set E2B_DIR to the mobile E2B weights directory}"
: "${E4B_DIR:?Set E4B_DIR to the mobile E4B weights directory}"
pkgdir="$BRIEF_WORKSPACE/framework/native/packages/MagneticIntelligence"
srcdir="$pkgdir/Sources/MagneticIntelligence"
fwdir="$pkgdir/.build/llama.xcframework/ios-arm64_x86_64-simulator"
xcrun --sdk iphonesimulator swiftc -O -parse-as-library -target arm64-apple-ios27.0-simulator \
  -sdk "$(xcrun --sdk iphonesimulator --show-sdk-path)" -F "$fwdir" -framework llama \
  -Xlinker -rpath -Xlinker "$fwdir" tools/AppleTextReader.swift tools/MobileTextReader.swift \
  "$srcdir/DownloadableModel.swift" "$srcdir/LocalModelCatalog.swift" \
  "$srcdir/LocalModelGeneration.swift" "$srcdir/ResidentLocalModel.swift" \
  "$srcdir/TextGeneration.swift" -o mobile-text-reader
xcrun simctl spawn "$SIMULATOR_ID" "$PWD/mobile-text-reader" "$PWD" e2b "$E2B_DIR"
xcrun simctl spawn "$SIMULATOR_ID" "$PWD/mobile-text-reader" "$PWD" e4b "$E4B_DIR"
