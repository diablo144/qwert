globalThis.ReconRelaySecretScan = (() => {
  const names = `access_key access_token admin_pass admin_user algolia_admin_key algolia_api_key alias_pass alicloud_access_key amazon_secret_access_key amazonaws ansible_vault_password api_key api_key_secret api_key_sid api_secret apikey apiSecret app_debug app_id app_key app_log_level app_secret appkey appkeysecret application_key appsecret auth_token authorizationToken authsecret aws_access aws_access_key_id aws_bucket aws_key aws_secret aws_secret_key aws_token AWSSecretKey b2_app_key bintray_apikey bintray_gpg_password bintray_key bintraykey bluemix_api_key bluemix_pass browserstack_access_key bucket_password bucketeer_aws_access_key_id bucketeer_aws_secret_access_key built_branch_deploy_key bx_password cache_s3_secret_key cattle_access_key cattle_secret_key certificate_password ci_deploy_password client_secret client_zpk_secret_key clojars_password cloud_api_key cloud_watch_aws_access_key cloudant_password cloudflare_api_key cloudflare_auth_key cloudinary_api_secret codecov_token connectionstring consumer_key consumer_secret credentials cypress_record_key database_password datadog_api_key datadog_app_key db_password db_username dbpasswd dbpassword dbuser deploy_password digitalocean_ssh_key_body docker_hub_password docker_key docker_pass docker_passwd docker_password dockerhub_password dockerhubpassword droplet_travis_password dynamoaccesskeyid dynamosecretaccesskey elasticsearch_password encryption_key encryption_password heroku_api_key sonatype_password awssecretkey private_key secret_key signing_key jwt_secret bearer_token`.split(/\s+/);
  const assignment = new RegExp(String.raw`["']?(${names.join('|')})["']?\s*[:=]\s*["']([^"']{8,512})["']`, 'gi');
  const isPlaceholder = value => /^(your[_ -]|example|sample|changeme|change_me|placeholder|replace_me|xxx+|\$\{|<[^>]+>)/i.test(String(value));
  const mask = value => { const s = String(value).slice(0, 512); return s.length <= 4 ? '••••' : '••••••••' + s.slice(-4); };
  function scanText(text, source, kind = 'JavaScript response body') {
    const hits = [];
    if (typeof text !== 'string') return hits;
    assignment.lastIndex = 0;
    let match;
    while ((match = assignment.exec(text)) && hits.length < 100) {
      if (isPlaceholder(match[2])) continue;
      const masked = mask(match[2]);
      const identity = `${match[1].toLowerCase()}|${masked}|${source}`;
      if (!hits.some(hit => hit.identity === identity)) hits.push({ identity, name: match[1], masked, source, kind });
    }
    return hits;
  }
  return { names, isSensitiveName: name => names.some(x => x.toLowerCase() === String(name).toLowerCase()), isPlaceholder, mask, scanText };
})();
