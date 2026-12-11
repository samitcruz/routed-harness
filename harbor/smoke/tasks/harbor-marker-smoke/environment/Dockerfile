FROM ubuntu:24.04

RUN apt-get update && apt-get install -y --no-install-recommends \
    bash coreutils ca-certificates curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Preinstall Node 22 + Pi 1.8.0 so Harbor agent setup can use skip_install.
ENV NVM_DIR=/root/.nvm
RUN curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.2/install.sh | bash \
  && . "$NVM_DIR/nvm.sh" \
  && nvm install 22 \
  && nvm alias default 22 \
  && npm install -g --ignore-scripts @earendil-works/pi-coding-agent@1.8.0 \
  && pi --version

# Ensure non-interactive shells find nvm/node/pi
RUN echo 'export NVM_DIR="/root/.nvm"' >> /root/.bashrc \
  && echo '[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"' >> /root/.bashrc

WORKDIR /app
