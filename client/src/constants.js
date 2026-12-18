export const STATUSES = ['wishlist', 'applied', 'interviewing', 'offer', 'rejected'];

export const STATUS_LABELS = {
  wishlist: 'Wishlist',
  applied: 'Applied',
  interviewing: 'Interviewing',
  offer: 'Offer',
  rejected: 'Rejected',
};

export const SORT_OPTIONS = [
  { value: '-appliedDate', label: 'Newest first' },
  { value: 'appliedDate', label: 'Oldest first' },
  { value: 'company', label: 'Company A-Z' },
  { value: '-company', label: 'Company Z-A' },
];

export const PAGE_SIZE = 10;
