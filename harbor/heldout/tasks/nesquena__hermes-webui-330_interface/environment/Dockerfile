FROM swerebench/sweb.eval.x86_64.nesquena_1776_hermes-webui-330_interface:latest

ENV _JAVA_OPTIONS=""

ARG UV_URL=https://astral.sh/uv/0.7.13/install.sh
RUN (curl -fsSL "$UV_URL" 2>/dev/null || wget -qO- "$UV_URL") | UV_INSTALL_DIR=/usr/local/bin sh
RUN mkdir -p /logs

# Bake Node 22.21+ + Pi 1.8.0 (Pi requires node>=22.19; avoid nvm at agent-setup time).
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl xz-utils \
  && curl -fsSL https://nodejs.org/dist/v22.21.1/node-v22.21.1-linux-x64.tar.xz \
    | tar -xJ -C /usr/local --strip-components=1 \
  && node -v && npm -v \
  && npm install -g --ignore-scripts @earendil-works/pi-coding-agent@1.8.0 \
  && command -v pi && pi --version \
  && rm -rf /var/lib/apt/lists/*

