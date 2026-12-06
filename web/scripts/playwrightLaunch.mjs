import { chromium } from '@playwright/test';

export function chromiumLaunchOptions(options = {}) {
  return {
    headless: true,
    ...options,
    ...(process.env.STUDIO_CHROME ? { executablePath: process.env.STUDIO_CHROME } : {}),
  };
}

export function launchStudioChromium(options = {}) {
  return chromium.launch(chromiumLaunchOptions(options));
}

export function launchStudioChromiumServer(options = {}) {
  return chromium.launchServer(chromiumLaunchOptions(options));
}
