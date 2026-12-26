import type { Kit, WorldSet } from "../kit";
import { makeBlood } from "./blood";
import { makeDrive } from "./drive";
import { makeGallery } from "./gallery";
import { makeParcels } from "./parcels";
import { makeServers } from "./servers";
import { makeStadium } from "./stadium";
import { makeTactics } from "./tactics";

/** Project sets in the order you meet them. The first one is stop 1. */
export const SETS: ((kit: Kit) => WorldSet)[] = [makeStadium, makeServers, makeTactics, makeBlood, makeParcels, makeDrive, makeGallery];
