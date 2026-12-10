# This file is a part of the ergofox project
# Copyright 2020 Alex Woroschilow (alex@ergofox.me)
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
# http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
FROM ubuntu:26.04
ENV DEBIAN_FRONTEND=noninteractive
ENV NODE_OPTIONS=--max-old-space-size=8192
ENV WINEDLLOVERRIDES="mscoree,mshtml="
ENV WINEDEBUG="-all"
ENV DISPLAY=:99

ARG UID
ARG GID
ARG USER
ARG ENVIRONMENT
ARG DEBUG

# `apt-get update` must run in the same layer as every install: Docker caches
# package lists per layer, while Ubuntu drops superseded versions from the
# mirrors, so a stale layer ends up requesting .debs that no longer exist
# (404 on libc6-dev/libc-dev-bin & friends).
RUN apt-get update -y --fix-missing && \
        apt-get install -y apt-utils software-properties-common && \
        apt-get upgrade -y && \
        apt-get install -y htop mc gcc g++ make wget curl && \
        rm -rf /var/lib/apt/lists/*

# Pin pnpm to the major matching the lockfile (lockfileVersion 9): newer
# releases turn "ignored build scripts" into a hard install error.
RUN curl -sL https://deb.nodesource.com/setup_22.x | bash - && \
        apt-get update && \
        apt-get install -y nodejs && \
        npm install --global pnpm@10 && \
        rm -rf /var/lib/apt/lists/*

RUN mkdir --parents /srv

RUN groupadd -f -g ${GID:-1000} ${USER:-developer} \
    && useradd -m -o -u ${UID:-1000} -g ${GID:-1000} ${USER:-developer}

RUN mkdir --parents /srv && \
    chown -R ${USER:-developer}:${USER:-developer} /srv

USER ${USER:-developer}
