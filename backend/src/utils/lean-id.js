function withId(doc) {
  if (!doc) return doc;
  const { _id, __v, ...rest } = doc;
  return { id: String(_id), ...rest };
}

const withIds = (docs) => docs.map(withId);

module.exports = { withId, withIds };
