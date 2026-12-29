import { createTextSaver } from './saveText';

/** Saves a recording through the real browser. */
export const saveTextToDisk = createTextSaver({ document, URL });
