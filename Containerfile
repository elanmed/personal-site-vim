FROM ubuntu:24.04
ENV DEBIAN_FRONTEND=noninteractive

RUN set -eu; \
    out=$(apt-get -qq update && apt-get -qq install -y git zsh sudo curl apt-utils libatomic1 unzip 2>&1) || { printf '%s\n' "$out" >&2; exit 1; }; \
    apt-get -qq clean >/dev/null

RUN echo 'debconf debconf/frontend select Noninteractive' | debconf-set-selections
ENV SHELL=/usr/bin/zsh
ENV LANG=C.UTF-8

RUN git clone --quiet https://github.com/elanmed/dotfiles "$HOME/.dotfiles" && \
    cd ~/.dotfiles && \
    sed -i 's|git@github.com:|https://github.com/|g' .gitmodules && \
    git submodule sync -q

RUN cd ~/.dotfiles && bash bootstrap.sh -p apt -d headless

RUN . "$HOME/.nvm/nvm.sh" && nvm use node >/dev/null && \
    out=$(npx --yes playwright install-deps chromium 2>&1) || { printf '%s\n' "$out" >&2; exit 1; }
