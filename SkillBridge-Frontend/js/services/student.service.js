import { api, downloadFile } from '../core/api.js';

export const studentService = {
  getProfile: () => api.get('student/profile.php').then((d) => d.profile),
  updateProfile: (payload) => api.put('student/profile.php', payload),
  uploadCv(file) {
    const form = new FormData();
    form.append('cv', file);
    return api.upload('student/cv_upload.php', form);
  },
  deleteCv: () => api.delete('student/cv_delete.php', {}),
  downloadCv: (studentId, fallbackName = 'cv') => downloadFile('cv/download.php', { student_id: studentId }, fallbackName),
};
