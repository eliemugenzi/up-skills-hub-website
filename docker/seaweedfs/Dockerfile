# File storage for Up Skills Hub: SeaweedFS with its S3 API, used by the API
# for uploads (payment screenshots, recommendation letters, later photos and
# CVs). The same image runs in development (docker-compose.yml) and on
# Railway (root directory docker/seaweedfs, config railway.json). See
# docs/deployment.md. Build context: this folder.
#
# Pinned: upgrade deliberately, after reading SeaweedFS's release notes, and
# check docker/seaweedfs/start.sh still works with the new version.
FROM chrislusf/seaweedfs:4.52

COPY start.sh /usr/local/bin/start-storage.sh
RUN chmod 755 /usr/local/bin/start-storage.sh

# All data (files, the filer's index, the master's state) lives in /data.
# No VOLUME instruction: Railway refuses it. Attach a Railway volume at /data
# instead; docker-compose.yml mounts the storage-data volume there.

EXPOSE 8333
ENTRYPOINT ["/usr/local/bin/start-storage.sh"]
