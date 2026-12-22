<script setup lang="ts">
import type { UserProfileRespVO } from '#/api/system/user/profile';
import type { CropperUploadParams } from '#/components/cropper';

import { computed, ref } from 'vue';

import { IconifyIcon } from '@youxu/icons';
import { preferences } from '@youxu/preferences';
import { buildUUID, formatDateTime } from '@youxu/utils';

import { Descriptions, DescriptionsItem, Tooltip } from 'ant-design-vue';

import { updateUserProfile } from '#/api/system/user/profile';
import { CropperAvatar } from '#/components/cropper';
import { useUpload } from '#/components/upload/use-upload';

const props = defineProps<{
  profile?: UserProfileRespVO;
}>();

const emit = defineEmits<{ success: [] }>();
const presets = [
  { name: '蓝色', url: '/avatars/avatar-blue.png' },
  { name: '薄荷绿', url: '/avatars/avatar-mint.png' },
  { name: '粉色', url: '/avatars/avatar-pink.png' },
  { name: '黄色', url: '/avatars/avatar-yellow.png' },
];
const currentAvatar = computed(
  () => props.profile?.avatar || preferences.app.defaultAvatar,
);
const saving = ref(false);

async function selectAvatar(avatar: string) {
  if (saving.value || avatar === props.profile?.avatar) return;
  saving.value = true;
  try {
    await updateUserProfile({ avatar });
    emit('success');
  } finally {
    saving.value = false;
  }
}

function randomAvatar() {
  const choices = presets.filter(({ url }) => url !== currentAvatar.value);
  const choice = choices[Math.floor(Math.random() * choices.length)];
  if (choice) return selectAvatar(choice.url);
}

/** 上传头像并保存到个人资料，返回头像 URL */
async function uploadAvatar({ file }: CropperUploadParams) {
  const { httpRequest } = useUpload();
  // 1. 裁剪结果为 PNG，换成唯一文件名，避免同日同名的头像相互覆盖
  const avatarFile = new File([file], `avatar_${buildUUID()}.png`, {
    type: file.type,
  });
  // 2. 上传文件，得到头像 URL
  const avatar = await httpRequest(avatarFile);
  // 3. 保存到个人资料
  await updateUserProfile({ avatar });
  return avatar;
}
</script>

<template>
  <div v-if="profile">
    <div class="flex flex-col items-center">
      <Tooltip title="点击上传头像">
        <CropperAvatar
          :show-btn="false"
          :upload-api="uploadAvatar"
          :value="currentAvatar"
          :width="120"
          @change="emit('success')"
        />
      </Tooltip>
      <div class="mt-4 flex flex-wrap items-center justify-center gap-3">
        <button
          v-for="item in presets"
          :key="item.url"
          type="button"
          :aria-pressed="item.url === currentAvatar"
          :disabled="saving"
          class="rounded-full p-0.5 hover:ring-2 hover:ring-primary/50 aria-pressed:ring-2 aria-pressed:ring-primary"
          @click="selectAvatar(item.url)"
        >
          <img
            :src="item.url"
            :alt="`${item.name}头像`"
            class="size-10 rounded-full"
          />
        </button>
      </div>
      <button
        type="button"
        class="mt-3 text-primary hover:underline disabled:opacity-50"
        :disabled="saving"
        @click="randomAvatar"
      >
        随机换一张
      </button>
    </div>
    <div class="mt-8">
      <Descriptions :column="2">
        <DescriptionsItem>
          <template #label>
            <div class="flex items-center">
              <IconifyIcon icon="ant-design:user-outlined" class="mr-1" />
              用户账号
            </div>
          </template>
          {{ profile.username }}
        </DescriptionsItem>
        <DescriptionsItem>
          <template #label>
            <div class="flex items-center">
              <IconifyIcon
                icon="ant-design:user-switch-outlined"
                class="mr-1"
              />
              所属角色
            </div>
          </template>
          {{ profile.roles.map((role) => role.name).join(',') }}
        </DescriptionsItem>
        <DescriptionsItem>
          <template #label>
            <div class="flex items-center">
              <IconifyIcon icon="ant-design:phone-outlined" class="mr-1" />
              手机号码
            </div>
          </template>
          {{ profile.mobile }}
        </DescriptionsItem>
        <DescriptionsItem>
          <template #label>
            <div class="flex items-center">
              <IconifyIcon icon="ant-design:mail-outlined" class="mr-1" />
              用户邮箱
            </div>
          </template>
          {{ profile.email }}
        </DescriptionsItem>
        <DescriptionsItem>
          <template #label>
            <div class="flex items-center">
              <IconifyIcon icon="ant-design:team-outlined" class="mr-1" />
              所属部门
            </div>
          </template>
          {{ profile.dept?.name }}
        </DescriptionsItem>
        <DescriptionsItem>
          <template #label>
            <div class="flex items-center">
              <IconifyIcon
                icon="ant-design:usergroup-add-outlined"
                class="mr-1"
              />
              所属岗位
            </div>
          </template>
          {{ profile.posts?.map((post) => post.name).join(',') }}
        </DescriptionsItem>
        <DescriptionsItem>
          <template #label>
            <div class="flex items-center">
              <IconifyIcon
                icon="ant-design:clock-circle-outlined"
                class="mr-1"
              />
              创建时间
            </div>
          </template>
          {{ formatDateTime(profile.createTime) }}
        </DescriptionsItem>
        <DescriptionsItem>
          <template #label>
            <div class="flex items-center">
              <IconifyIcon icon="ant-design:login-outlined" class="mr-1" />
              登录时间
            </div>
          </template>
          {{ formatDateTime(profile.loginDate) }}
        </DescriptionsItem>
      </Descriptions>
    </div>
  </div>
</template>
