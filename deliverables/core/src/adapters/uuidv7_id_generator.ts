/**
 * @module
 * The identifier generator for stored rows: UUIDv7, so ids made later sort later and indexes grow at the end.
 */

import { uuidv7 } from "uuidv7";
import type { IdGenerator } from "../ports/id_generator.js";

export const newUuidV7: IdGenerator = () => uuidv7();
