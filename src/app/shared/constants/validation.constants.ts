export const VALIDATION_PATTERNS = {
  EMAIL: /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/,
  PASSWORD: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
  URL: /^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.-]*)*\/?$/,
  IMAGE_URL: /^(https?:\/\/)([\w-]+\.)+[\w-]+(?:\/[\w\-./%+]*)*\.(?:png|jpe?g|gif|svg|webp)(?:\?[\w\-./?%&=]*)?$/i
};

export const VALIDATION_MESSAGES = {
  EMAIL: {
    required: 'Email is required',
    pattern: 'Please enter a valid email address'
  },
  PASSWORD: {
    required: 'Password is required',
    pattern: 'Password must be at least 8 characters with uppercase, lowercase, number and special character'
  },
  NAME: {
    required: 'Name is required',
    minlength: 'Name must be at least 2 characters'
  },
  PROFILE_IMAGE: {
    required: 'Profile image URL is required',
    pattern: 'Please enter a valid image URL'
  },
  ROLE: {
    required: 'Role is required'
  }
};

export const ROLE_OPTIONS = [
  { value: 'project_owner', label: 'Project Owner' },
  { value: 'assignee', label: 'Assignee' }
];