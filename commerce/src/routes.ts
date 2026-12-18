import {houseRulesRoutes} from "./house-rules.ts";
import {rankingRoutes} from './rankings.ts';
import {serviceCountRoutes} from './service-counts.ts';
import {wooRoutes} from "./woo.ts";
import {nkutoRoutes} from './nkuto.ts';
import {launchRoutes} from './launch.ts';
import {shopifyRoutes} from './shopify.ts';
import {audienceRoutes} from './audience.ts';
import { diagnosticRoutes } from './diagnostics.ts';
// Every group of API routes, in one list so the server and the tests wire up the same app.
// Order matters: authRoutes loads the session for everything after it.
import type { Route } from './app.ts';
import {homepageRoutes} from './homepage.ts';
import { h5AdRoutes } from './h5-ads.ts';
import { adPlacementRoutes } from './ad-placements.ts';
import { adminRoutes } from './admin.ts';
import { authRoutes } from './auth.ts';
import { boutiqueRoutes } from './boutique.ts';
import { engagementRoutes } from './engagement.ts';
import { featureRoutes } from './features.ts';
import { usernameRoutes } from './username-rules.ts';
import { friendRoutes } from './friends.ts';
import { orderRoutes } from './orders/routes.ts';
import { operationsRoutes } from './operations.ts';
import { studioRoomRoutes } from './studio-rooms.ts';
import { paidCityRoutes } from './paid-cities.ts';
import { playerProfileRoutes } from './player-profiles.ts';
import { storeRoutes } from './stores.ts';
import { webhookRoutes } from './webhooks.ts';
import { xsollaRoutes } from './xsolla.ts';
import { worldVoteRoutes } from './world-votes.ts';

import { vendorVoiceRoutes } from './vendor-voice.ts';
import { voiceModerationRoutes } from './voice-moderation.ts';
import { voiceAgeRoutes } from './voice-age.ts';

export const routes: Route[] = [serviceCountRoutes, authRoutes, houseRulesRoutes, rankingRoutes, wooRoutes, nkutoRoutes, launchRoutes, audienceRoutes, diagnosticRoutes, homepageRoutes, playerProfileRoutes, worldVoteRoutes, voiceModerationRoutes, usernameRoutes, friendRoutes, voiceAgeRoutes, vendorVoiceRoutes, boutiqueRoutes, featureRoutes, adPlacementRoutes, h5AdRoutes, storeRoutes, shopifyRoutes, adminRoutes, orderRoutes, operationsRoutes, engagementRoutes, webhookRoutes, xsollaRoutes, paidCityRoutes, studioRoomRoutes];
