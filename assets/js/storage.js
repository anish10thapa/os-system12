// ============================================================
// AGENCY OS - STORAGE & FILE UPLOAD HANDLER
// ============================================================

const StorageModule = {
  // Configured in Supabase Studio: create bucket 'agency-files'
  bucket: 'agency-files',
  
  async uploadFile(file, pathPrefix = 'general') {
    if (IS_BYPASS()) {
      throw new Error('File uploads are disabled in offline bypass mode');
    }
    if (!file) throw new Error('No file selected');

    // 500MB limit (checked on client, also enforced via Supabase policies)
    const MAX_SIZE = 500 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      throw new Error('File exceeds 500MB limit');
    }

    const fileExt = file.name.split('.').pop();
    const fileName = `${generateId()}.${fileExt}`;
    const filePath = `${pathPrefix}/${fileName}`;

    try {
      const { data, error } = await supabase.storage
        .from(this.bucket)
        .upload(filePath, file);

      if (error) throw error;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from(this.bucket)
        .getPublicUrl(filePath);

      // Log to file_archives for retention tracking
      await supabase.from('file_archives').insert({
        original_path: filePath,
        file_name: file.name,
        file_size: file.size,
        uploaded_by: AppState.user.id
      });

      return {
        url: urlData.publicUrl,
        path: filePath,
        name: file.name,
        type: fileExt
      };
    } catch (error) {
      console.error('Upload Error:', error);
      throw new Error(`Upload failed: ${error.message}`);
    }
  },

  async deleteFile(filePath) {
    try {
      const { error } = await supabase.storage
        .from(this.bucket)
        .remove([filePath]);

      if (error) throw error;

      // Update archive status
      await supabase.from('file_archives')
        .update({ status: 'deleted' })
        .eq('original_path', filePath);
        
      return true;
    } catch (error) {
      console.error('Delete Error:', error);
      throw new Error(`Failed to delete file: ${error.message}`);
    }
  },

  // Helper for UI file inputs
  setupFileInput(inputId, previewId, onComplete) {
    const input = document.getElementById(inputId);
    if (!input) return;

    input.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const btn = input.previousElementSibling;
      const originalText = btn.innerHTML;
      btn.innerHTML = '<div class="loader" style="width:16px;height:16px;border-width:2px;border-top-color:#fff"></div>';
      btn.disabled = true;

      try {
        const result = await this.uploadFile(file);
        
        if (previewId) {
          const preview = document.getElementById(previewId);
          if (preview) {
            preview.innerHTML = `
              <div class="flex-between p-2 mt-2" style="background:var(--bg-hover);border-radius:var(--radius-sm)">
                <span class="text-sm truncate">${result.name}</span>
                <span class="text-xs text-success">Uploaded</span>
              </div>
            `;
          }
        }

        if (onComplete) onComplete(result);
        showToast('File uploaded successfully', 'success');

      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
        input.value = ''; // Reset
      }
    });
  }
};
