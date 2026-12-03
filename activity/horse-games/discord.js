// Inside Discord: tells it the game is up, and drops the camera shake when the device runs hot. The game needs to know
// nothing about who is playing, so it asks for no permission.

import { followDiscord } from '../connection.js';

export async function joinDiscord() {
  if (!new URLSearchParams(location.search).has('frame_id')) return;
  const { clientId } = await (await fetch(new URL('api/config', location.href))).json();
  const { DiscordSDK, Common } = await import('@discord/embedded-app-sdk');
  const sdk = new DiscordSDK(clientId);
  await sdk.ready();
  followDiscord(sdk, Common, { compact() {} });
}
