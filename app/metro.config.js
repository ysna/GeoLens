const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The on-device photo hint model (assets/model) ships as an app asset.
config.resolver.assetExts.push('tflite');

module.exports = config;
