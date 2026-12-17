const error = (status, message) => new Response(message, {
  status, headers: {'Cache-Control':'no-store', 'Content-Type':'text/plain; charset=utf-8'}
});

export default {
  async fetch(request) {
    if (request.method !== 'POST') return error(405, 'POST required.');
    const url = new URL(request.url);
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return error(403, 'Submit from this website.');
    if (Number(request.headers.get('content-length')) > 4400000)
      return error(413, 'Please use a resume under 4 MB.');

    let form;
    try { form = await request.formData(); }
    catch { return error(400, 'Invalid submission.'); }
    const get = key => typeof form.get(key) === 'string' ? form.get(key).trim() : '';
    const career = url.searchParams.get('career') === '1' || url.pathname === '/mail.php';
    const fields = career ? ['name','last_name','email','phone','address','highest_qual','post_applied_for'] : ['name','email'];
    if (fields.some(key => !get(key) || get(key).length > 500) ||
        !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(get('email')) ||
        get('email').length > 254 || get('subject').length > 300 ||
        (get('message') || get('comment')).length > 10000)
      return error(400, 'Please check the required fields and email address.');

    const mail = {
      from: process.env.MAIL_FROM,
      to: ['info@gtechinfra.in'],
      reply_to: get('email'),
      subject: career ? 'G-Tech career application' : 'G-Tech website enquiry',
      text: [...fields,'subject','message','comment'].filter(get)
        .map(key => key.replaceAll('_',' ') + ': ' + get(key)).join('\n\n')
    };
    if (career) {
      const file = form.get('attachment');
      if (!file?.size || file.size > 4000000)
        return error(400, 'Attach a resume up to 4 MB.');
      const ext = file.name.split('.').pop().toLowerCase();
      const signatures = new Map([['pdf','255044462d'],['doc','d0cf11e0a1b11ae1'],['docx','504b0304']]);
      const data = Buffer.from(await file.arrayBuffer());
      if (!signatures.has(ext) || !data.subarray(0,8).toString('hex').startsWith(signatures.get(ext)) ||
          (ext === 'docx' && !data.includes('word/document.xml')))
        return error(400, 'Please upload a PDF, DOC or DOCX resume.');
      mail.attachments = [{filename:'resume.'+ext, content:data.toString('base64')}];
    }
    const key = process.env.RESEND_API_KEY;
    if (!key || !mail.from) return error(503, 'Email unavailable. Please contact info@gtechinfra.in.');
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method:'POST', signal:AbortSignal.timeout(12000),
        headers:{Authorization:'Bearer '+key, 'Content-Type':'application/json'},
        body:JSON.stringify(mail)
      });
      if (response.ok && (await response.json()).id)
        return new Response(null,{status:303, headers:{Location:'/thank-you.html','Cache-Control':'no-store'}});
    } catch { /* Never log form contents, attachments or credentials. */ }
    return error(502, 'Unable to submit. Please contact info@gtechinfra.in.');
  }
};
