const mongoose = require('mongoose');

const STATUSES = ['wishlist', 'applied', 'interviewing', 'offer', 'rejected'];

const applicationSchema = new mongoose.Schema(
  {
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
    salary: { type: Number, min: [0, 'Salary cannot be negative'] },
    appliedDate: { type: Date, default: Date.now },
    notes: { type: String, trim: true, maxlength: [2000, 'Notes must be at most 2000 characters'], default: '' },
  },
  { timestamps: true }
);

// Most list queries filter by status and sort by date.
applicationSchema.index({ status: 1, appliedDate: -1 });

applicationSchema.set('toJSON', {
  versionKey: false,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    return ret;
  },
});

const Application = mongoose.model('Application', applicationSchema);

module.exports = { Application, STATUSES };
