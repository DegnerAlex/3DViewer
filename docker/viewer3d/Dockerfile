# Copyright 2026 Alex Degner (alex@ergofox.me)
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

FROM ubuntu:24.04

RUN apt-get update && apt-get install -y libwebkit2gtk-4.1-dev \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev \
  pkg-config libudev-dev libasound2-dev libpcsclite-dev \
  cmake \
  git \
  libwayland-client0 \
  libwayland-egl1 \
  libwayland-cursor0 \
  clang \
  fuse3 \
  && rm -rf /var/lib/apt/lists/*

RUN curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y 
ENV PATH="/root/.cargo/bin:${PATH}"
RUN rustup update

RUN cargo install tauri-cli --version "^2.0.0" --locked && \
    cargo install create-tauri-app --locked

# Pin pnpm to the major matching the lockfile (lockfileVersion 9): newer
# releases turn "ignored build scripts" into a hard install error.
RUN curl -sL https://deb.nodesource.com/setup_22.x | bash - && \
        apt-get update && \
        apt-get install -y nodejs && \
        npm install --global pnpm@10 && \
        rm -rf /var/lib/apt/lists/*

# ── Android (tauri android) ──────────────────────────────────────────────────
# Version pinned to what tauri-cli expects for mobile: compileSdk 37 and NDK
# 29.0.13846066 (see tauri-cli src/mobile/android/mod.rs). The SDK lives in
# $ANDROID_HOME so `cargo tauri android` finds it without extra flags.
ARG ANDROID_SDK=/opt/android-sdk
ARG ANDROID_PLATFORM=android-37.2
ARG ANDROID_BUILD_TOOLS=37.0.0
ARG ANDROID_NDK=29.0.13846066
ARG ANDROID_CMDLINE_TOOLS=commandlinetools-linux-17093898_latest.zip

ENV ANDROID_HOME=${ANDROID_SDK} \
    ANDROID_SDK_ROOT=${ANDROID_SDK} \
    JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 \
    NDK_HOME=${ANDROID_SDK}/ndk/${ANDROID_NDK} \
    PATH=${PATH}:${ANDROID_SDK}/cmdline-tools/latest/bin:${ANDROID_SDK}/platform-tools

RUN apt-get update && \
        apt-get install -y --no-install-recommends openjdk-21-jdk-headless unzip && \
        rm -rf /var/lib/apt/lists/*

RUN mkdir -p "${ANDROID_SDK}/cmdline-tools" && \
        curl -fsSL "https://dl.google.com/android/repository/${ANDROID_CMDLINE_TOOLS}" \
            -o /tmp/cmdline-tools.zip && \
        unzip -q /tmp/cmdline-tools.zip -d "${ANDROID_SDK}/cmdline-tools" && \
        mv "${ANDROID_SDK}/cmdline-tools/cmdline-tools" "${ANDROID_SDK}/cmdline-tools/latest" && \
        rm /tmp/cmdline-tools.zip

# Accept the SDK licences once so Gradle may also fetch anything else it needs.
RUN yes | sdkmanager --sdk_root="${ANDROID_SDK}" --licenses > /dev/null && \
        sdkmanager --sdk_root="${ANDROID_SDK}" --install \
            "platform-tools" \
            "platforms;${ANDROID_PLATFORM}" \
            "build-tools;${ANDROID_BUILD_TOOLS}" \
            "ndk;${ANDROID_NDK}"

# Rust cross-compilation targets used by `tauri android`.
RUN rustup target add \
        aarch64-linux-android \
        armv7-linux-androideabi \
        i686-linux-android \
        x86_64-linux-android

