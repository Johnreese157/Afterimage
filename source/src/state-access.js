/* Shared read-only state queries. This module owns no device state and performs
 * no dispatch. Maintenance/tracing admissions must not depend on the engine
 * merely to interpret the historical clamped/chuckClosed compatibility fields.
 */
(function(global){
  'use strict';
  const LAB=global.LAB=global.LAB||{};
  function isChuckClosed(state){
    return !!(state.chuckClosed||state.clamped);
  }
  LAB.stateAccess=Object.freeze({isChuckClosed});
})(typeof globalThis!=='undefined'?globalThis:this);
