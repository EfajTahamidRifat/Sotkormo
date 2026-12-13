// A small JSON-Schema subset validator (type, enum, required, properties,
// additionalProperties, items, minItems, minLength, maxLength, minimum,
// maximum, pattern, $ref). Enough for our content files, with no dependency.

function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (Number.isInteger(v)) return 'integer';
  return typeof v;
}

export function createSchemaValidator(schemas) {
  const byId = new Map(schemas.map((s) => [s.$id, s]));

  function resolve(ref, current) {
    const [file, pointer = ''] = ref.split('#');
    let node = file ? byId.get(file) : current;
    if (!node) throw new Error(`Unknown schema reference: ${ref}`);
    const root = node;
    for (const part of pointer.split('/').filter(Boolean)) node = node?.[part];
    if (!node) throw new Error(`Bad schema pointer: ${ref}`);
    return { node, root };
  }

  function check(schema, value, path, root, errors) {
    if (schema.$ref) {
      const { node, root: r } = resolve(schema.$ref, root);
      return check(node, value, path, r, errors);
    }
    const t = typeOf(value);
    if (schema.enum && !schema.enum.includes(value)) {
      errors.push(`${path}: must be one of ${schema.enum.join(', ')}`);
      return;
    }
    if (schema.type) {
      const ok = schema.type === t || (schema.type === 'number' && t === 'integer');
      if (!ok) { errors.push(`${path}: expected ${schema.type}, got ${t}`); return; }
    }
    if (t === 'string') {
      if (schema.minLength != null && value.trim().length < schema.minLength) errors.push(`${path}: too short`);
      if (schema.maxLength != null && value.length > schema.maxLength) errors.push(`${path}: too long`);
      if (schema.pattern && !new RegExp(schema.pattern).test(value)) errors.push(`${path}: does not match ${schema.pattern}`);
    }
    if (t === 'integer' || t === 'number') {
      if (schema.minimum != null && value < schema.minimum) errors.push(`${path}: below ${schema.minimum}`);
      if (schema.maximum != null && value > schema.maximum) errors.push(`${path}: above ${schema.maximum}`);
    }
    if (t === 'array') {
      if (schema.minItems != null && value.length < schema.minItems) errors.push(`${path}: needs at least ${schema.minItems} items`);
      if (schema.items) value.forEach((v, i) => check(schema.items, v, `${path}[${i}]`, root, errors));
    }
    if (t === 'object') {
      for (const key of schema.required || []) {
        if (!(key in value)) errors.push(`${path}: missing "${key}"`);
      }
      const props = schema.properties || {};
      for (const [key, v] of Object.entries(value)) {
        if (props[key]) check(props[key], v, `${path}.${key}`, root, errors);
        else if (schema.additionalProperties === false) errors.push(`${path}: unexpected "${key}"`);
      }
    }
  }

  return function validate(schemaId, value) {
    const schema = byId.get(schemaId);
    if (!schema) throw new Error(`Unknown schema: ${schemaId}`);
    const errors = [];
    check(schema, value, schemaId, schema, errors);
    return errors;
  };
}
