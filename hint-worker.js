'use strict';
importScripts('puzzle-rules.js', 'hint-engine.js');
self.onmessage = event => {
  try { self.postMessage({ requestId: event.data.requestId, suggestion: self.ParcelHints.suggest(event.data.state) }); }
  catch (error) { self.postMessage({ requestId: event.data.requestId, suggestion: { kind: 'unavailable' } }); }
};
