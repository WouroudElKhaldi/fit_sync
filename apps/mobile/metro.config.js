const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

// Expo finds the packages of the monorepo by itself.
module.exports = withNativeWind(getDefaultConfig(__dirname), { input: "./global.css" });
