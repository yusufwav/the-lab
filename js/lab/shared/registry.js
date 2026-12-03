/*
 * Lab registry — domain-agnostic property engine.
 *
 * A property is a plain object:
 *   { id, label, group, hint, evaluate(subject, context) }
 *
 * evaluate returns:
 *   { status: 'pass' | 'fail' | 'info' | 'na',
 *     value, detail, witness }
 *
 * The registry knows nothing about graphs, functions or canvases. The same
 * engine drives the graph builder now and can drive numerical methods later.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  var STATUS = { PASS: 'pass', FAIL: 'fail', INFO: 'info', NA: 'na' };

  function create(defs) {
    var items = [];
    var listeners = new Set();

    function emit() {
      listeners.forEach(function (fn) {
        try { fn(items.slice()); } catch (e) { /* a listener must not break the registry */ }
      });
    }

    function validate(def) {
      if (!def || typeof def !== 'object') throw new Error('property must be an object');
      if (!def.id || typeof def.id !== 'string') throw new Error('property.id must be a string');
      if (!def.label) throw new Error('property.label is required');
      if (typeof def.evaluate !== 'function') throw new Error('property.evaluate must be a function');
      if (items.some(function (p) { return p.id === def.id; })) throw new Error('duplicate property id: ' + def.id);
    }

    function add(def) {
      validate(def);
      items.push(def);
      emit();
      return def;
    }

    function remove(id) {
      var before = items.length;
      items = items.filter(function (p) { return p.id !== id; });
      if (items.length !== before) emit();
      return items.length !== before;
    }

    function get(id) {
      return items.find(function (p) { return p.id === id; }) || null;
    }

    function evaluate(subject, context) {
      return items.map(function (def) {
        var result;
        try {
          result = def.evaluate(subject, context) || {};
        } catch (err) {
          result = {
            status: STATUS.NA,
            value: 'error',
            detail: String((err && err.message) || err),
          };
        }
        return {
          id: def.id,
          label: def.label,
          group: def.group || 'general',
          hint: def.hint || '',
          status: result.status || STATUS.INFO,
          value: result.value == null ? '' : String(result.value),
          detail: result.detail || '',
          witness: result.witness || null,
          meta: result.meta || null,
        };
      });
    }

    (defs || []).forEach(add);

    return {
      add: add,
      remove: remove,
      get: get,
      list: function () { return items.slice(); },
      evaluate: evaluate,
      subscribe: function (fn) { listeners.add(fn); return function () { listeners.delete(fn); }; },
    };
  }

  Lab.registry = { create: create, STATUS: STATUS };
})();
