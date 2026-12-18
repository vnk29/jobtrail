const mongoose = require('mongoose');

const STATUSES = ['wishlist', 'applied', 'interviewing', 'offer', 'rejected'];
// Statuses where the process is over, so follow-ups no longer matter.
const CLOSED_STATUSES = ['offer', 'rejected'];

const statusChangeSchema = new mongoose.Schema(
  {
    status: { type: String, enum: STATUSES, required: true },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    company: {
      type: String,
      required: [true, 'Company is required'],
      trim: true,
      maxlength: [100, 'Company must be at most 100 characters'],
    },
    role: {
      type: String,
      required: [true, 'Role is required'],
      trim: true,
      maxlength: [100, 'Role must be at most 100 characters'],
    },
    status: {
      type: String,
      enum: { values: STATUSES, message: 'Invalid status: {VALUE}' },
      default: 'applied',
    },
    location: { type: String, trim: true, maxlength: 100, default: '' },
    jobUrl: { type: String, trim: true, default: '' },
    salary: { type: Number, min: [0, 'Salary cannot be negative'], default: null },
    appliedDate: { type: Date, default: Date.now },
    followUpDate: { type: Date, default: null },
    notes: { type: String, trim: true, maxlength: [2000, 'Notes must be at most 2000 characters'], default: '' },
    statusHistory: { type: [statusChangeSchema], default: [] },
  },
  { timestamps: true }
);

// Every query is scoped to one user, then filtered and sorted.
applicationSchema.index({ user: 1, status: 1, appliedDate: -1 });
applicationSchema.index({ user: 1, followUpDate: 1 });

// Record each status change (including the initial one) in the timeline.
applicationSchema.pre('save', function recordStatusChange() {
  if (this.isNew || this.isModified('status')) {
    this.statusHistory.push({ status: this.status, changedAt: new Date() });
  }
});

applicationSchema.set('toJSON', {
  versionKey: false,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.user;
    return ret;
  },
});

const Application = mongoose.model('Application', applicationSchema);

module.exports = { Application, STATUSES, CLOSED_STATUSES };
