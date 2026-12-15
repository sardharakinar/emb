const QUERY_HOOKS = ['countDocuments', 'find', 'findOne', 'findOneAndUpdate', 'updateMany', 'updateOne'];

function softDeletePlugin(schema) {
  schema.add({ deletedAt: { type: Date, default: null, index: true } });

  schema.pre(QUERY_HOOKS, function excludeDeleted() {
    if (this.getOptions().withDeleted) return;
    const filter = this.getFilter();
    if (!Object.prototype.hasOwnProperty.call(filter, 'deletedAt')) this.where({ deletedAt: null });
  });

  schema.pre('aggregate', function excludeDeletedInAggregate() {
    if (this.options.withDeleted) return;
    this.pipeline().unshift({ $match: { deletedAt: null } });
  });

  schema.methods.softDelete = function softDelete(session) {
    this.deletedAt = new Date();
    return this.save({ session });
  };

  schema.methods.restore = function restore(session) {
    this.deletedAt = null;
    return this.save({ session });
  };
}

module.exports = softDeletePlugin;
