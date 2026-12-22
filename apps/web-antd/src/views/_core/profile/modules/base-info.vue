<script setup lang="ts">
import type { Recordable } from '@youxu/types';

import type {
  UserProfileRespVO,
  UserProfileUpdateReqVO,
} from '#/api/system/user/profile';

import { watch } from 'vue';

import { DICT_TYPE } from '@youxu/constants';
import { getIntDictOptions } from '@youxu/hooks';
import { $t } from '@youxu/locales';

import { Input, message } from 'ant-design-vue';

import { useVbenForm, z } from '#/adapter/form';
import { updateUserProfile } from '#/api/system/user/profile';

import { defaultSubtitle, useWorkspaceSubtitle } from '../../../../utils/workspace';

const props = defineProps<{
  profile?: UserProfileRespVO;
}>();

const emit = defineEmits<{
  (e: 'success'): void;
}>();

const subtitle = useWorkspaceSubtitle();

const [Form, formApi] = useVbenForm({
  commonConfig: {
    labelWidth: 70,
  },
  schema: [
    {
      label: '用户昵称',
      fieldName: 'nickname',
      component: 'Input',
      componentProps: {
        placeholder: '请输入用户昵称',
      },
      rules: 'required',
    },
    {
      label: '用户手机',
      fieldName: 'mobile',
      component: 'Input',
      componentProps: {
        placeholder: '请输入用户手机',
      },
      rules: 'mobile',
    },
    {
      label: '用户邮箱',
      fieldName: 'email',
      component: 'Input',
      componentProps: {
        placeholder: '请输入用户邮箱',
      },
      rules: z.string().email('请输入正确的邮箱'),
    },
    {
      label: '用户性别',
      fieldName: 'sex',
      component: 'RadioGroup',
      componentProps: {
        options: getIntDictOptions(DICT_TYPE.SYSTEM_USER_SEX),
        buttonStyle: 'solid',
        optionType: 'button',
      },
      rules: z.number(),
    },
  ],
  resetButtonOptions: {
    show: false,
  },
  submitButtonOptions: {
    content: '更新信息',
  },
  handleSubmit,
});

/** 提交基本资料 */
async function handleSubmit(values: Recordable<any>) {
  try {
    formApi.setLoading(true);
    // 提交表单
    if (values.mobile === '') {
      values.mobile = undefined;
    }
    await updateUserProfile(values as UserProfileUpdateReqVO);
    // 关闭并提示
    emit('success');
    message.success($t('ui.actionMessage.operationSuccess'));
  } catch (error) {
    console.error(error);
  } finally {
    formApi.setLoading(false);
  }
}

watch(
  () => props.profile,
  (newProfile) => {
    if (newProfile) {
      formApi.setValues(newProfile);
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="mt-4 md:w-full lg:w-1/2 2xl:w-2/5">
    <Form />
    <div class="mt-6 border-t pt-4">
      <label for="workspace-subtitle">工作台副标题</label>
      <Input
        id="workspace-subtitle"
        v-model:value="subtitle"
        class="mt-2"
        aria-label="工作台副标题"
        :placeholder="defaultSubtitle"
        :maxlength="60"
        allow-clear
      />
      <p class="mt-1 text-xs text-muted-foreground">本机自动保存，清空后恢复默认文案</p>
    </div>
  </div>
</template>
