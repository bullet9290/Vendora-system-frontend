<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import State from '../components/State.vue'
import Pager from '../components/Pager.vue'
import FormModal from '../components/FormModal.vue'
import { users, notifications, tenants } from '../api'
import { useAuth, useTenant, useToasts } from '../store'
import { usePaged, rows, options, clean } from '../utils'

const auth = useAuth()
const tenant = useTenant()
const toasts = useToasts()
const tab = ref('people')
const people = usePaged(users.list)
const roles = ref([])
const perms = ref([])
const modal = ref(null)
const error = ref('')
const members = ref([])
const memberAccounts = ref([])
const memberLoading = ref(false)
const memberError = ref('')
const memberRoles = ['owner', 'admin', 'staff', 'customer']
const memberRows = computed(() => members.value.map((member) => ({
  ...member,
  account: memberAccounts.value.find((user) => user.id === member.user_id),
})))
const availableAccounts = computed(() => memberAccounts.value
  .filter((user) => user.is_active !== false && !members.value.some((member) => member.user_id === user.id))
  .map((user) => ({ value: user.id, label: `${user.first_name} ${user.last_name} (${user.email})` })))

async function loadRoles() {
  error.value = ''
  try {
    const [roleRows, permissionRows] = await Promise.all([
      users.roles({ page_size: 100 }), users.permissions({ page_size: 100 }),
    ])
    roles.value = rows(roleRows)
    perms.value = rows(permissionRows)
  } catch (e) { error.value = e.message }
}
onMounted(loadRoles)
async function loadMembers() {
  memberError.value = ''
  if (!tenant.activeId) { memberError.value = 'Select a shop before managing its members.'; return }
  memberLoading.value = true
  try {
    const [memberResponse, peopleResponse] = await Promise.all([
      tenants.members(tenant.activeId), users.list({ page_size: 100 }),
    ])
    members.value = rows(memberResponse)
    memberAccounts.value = rows(peopleResponse)
  } catch (e) { memberError.value = e.message }
  finally { memberLoading.value = false }
}
watch(tab, (value) => { if (value === 'members') loadMembers(); else loadRoles() })
watch(() => tenant.activeId, () => { if (tab.value === 'members') loadMembers() })

const names = [{ key: 'first_name', label: 'First name', required: true }, { key: 'last_name', label: 'Last name', required: true }, { key: 'email', label: 'Email', type: 'email', required: true, wide: true }]
const simple = [{ key: 'name', label: 'Name', required: true, wide: true }, { key: 'description', label: 'Description', type: 'textarea' }]
const forms = computed(() => {
  const u = modal.value?.user
  const member = modal.value?.membership
  return {
    add: { title: 'Add a person', submitLabel: 'Add person', success: 'Account created', fields: [...names, { key: 'password', label: 'Temporary password', type: 'password', minlength: 8, required: true, wide: true, autocomplete: 'new-password' }], save: (m) => users.create(m) },
    edit: { title: 'Edit details', success: 'Details saved', initial: u, fields: names, save: (m) => users.update(u.id, m) },
    roles: { title: `Roles for ${u?.first_name}`, success: 'Roles saved', initial: { role_ids: u?.roles?.map((r) => r.id) }, fields: [{ key: 'role_ids', label: 'Roles', type: 'checks', options: roles.value.map((r) => ({ value: r.id, label: r.name })) }], save: (m) => users.setRoles(u.id, m.role_ids) },
    message: { title: `Message ${u?.first_name}`, submitLabel: 'Send', success: 'Message sent', fields: [
      { key: 'title', label: 'Subject', required: true, wide: true }, { key: 'message', label: 'Message', type: 'textarea', required: true },
      { key: 'notification_type', label: 'About', type: 'select', required: true, default: 'system', options: options(['system', 'order_confirmation', 'payment_received', 'delivery_update', 'low_stock_alert']) },
      { key: 'channel', label: 'Send by', type: 'select', required: true, default: 'in_app', options: options(['in_app', 'email', 'both']) },
    ], save: (m) => notifications.send(clean({ ...m, user_id: u.id, send_email_to: m.channel === 'in_app' ? '' : u.email })) },
    role: { title: 'New role', success: 'Role created', fields: [...simple, { key: 'permission_ids', label: 'What this role can do', type: 'checks', options: perms.value.map((p) => ({ value: p.id, label: p.name })) }], save: (m) => users.createRole(clean(m)) },
    permission: { title: 'New permission', success: 'Permission created', fields: [
      { key: 'name', label: 'Permission name', required: true, wide: true, maxlength: 80, hint: 'Use a clear action name, for example: View inventory.' },
      { key: 'description', label: 'What this permission allows', type: 'textarea', maxlength: 240, wide: true, hint: 'Explain exactly which action this permission grants.' },
    ], save: (m) => users.createPermission(clean(m)) },
    addMember: { title: 'Add shop member', submitLabel: 'Add member', success: 'Member added', fields: [
      { key: 'user_id', label: 'Existing account', type: 'select', required: true, options: availableAccounts.value },
      { key: 'role', label: 'Shop role', type: 'select', required: true, default: 'staff', options: options(memberRoles) },
    ], save: (m) => tenants.addMember(tenant.activeId, m) },
    editMember: { title: 'Shop member access', submitLabel: 'Save access', success: 'Member access updated', initial: { role: member?.role, is_active: member?.is_active }, fields: [
      { key: 'role', label: 'Shop role', type: 'select', required: true, options: options(memberRoles) },
      { key: 'is_active', label: 'Shop access is active', type: 'checkbox' },
    ], save: (m) => tenants.updateMember(tenant.activeId, member.user_id, m) },
  }
})
const openFor = (kind, u) => toasts.run(async () => { modal.value = { kind, user: await users.get(u.id) } })
const openRole = (role) => toasts.run(async () => { role.detail = await users.role(role.id) })
async function remove(u) {
  if (confirm(`Delete the account for ${u.first_name} ${u.last_name}?`) && await toasts.run(() => users.remove(u.id), 'Account deleted')) people.load()
}
async function removeMember(member) {
  const name = member.account ? `${member.account.first_name} ${member.account.last_name}` : member.user_id
  if (confirm(`Remove ${name} from this shop?`) && await toasts.run(() => tenants.removeMember(tenant.activeId, member.user_id), 'Shop member removed')) loadMembers()
}
function saved() { people.load(); loadRoles(); if (tab.value === 'members') loadMembers() }
</script>

<template>
  <div class="page-head">
    <div><h1>Team and customers</h1><p class="muted">Manage people, roles, and shop access.</p></div>
    <button v-if="tab === 'people'" class="btn" @click="modal = { kind: 'add' }">Add a person</button>
    <button v-else-if="tab === 'members'" class="btn" :disabled="!tenant.activeId || !availableAccounts.length" @click="modal = { kind: 'addMember' }">Add shop member</button>
    <button v-else-if="tab === 'roles'" class="btn" @click="modal = { kind: 'role' }">New role</button>
    <button v-else class="btn" @click="modal = { kind: 'permission' }">New permission</button>
  </div>
  <div class="tabs"><button v-for="[key, title] in [['people', 'People'], ['members', 'Shop members'], ['roles', 'Roles'], ['permissions', 'Permissions']]" :key="key" :class="{ on: tab === key }" @click="tab = key">{{ title }}</button></div>
  <template v-if="tab === 'people'">
    <div class="toolbar"><input v-model="people.search.value" type="search" class="grow" placeholder="Search by name or email" aria-label="Search people" /></div>
    <State :loading="people.loading.value" :error="people.error.value" :empty="!people.items.value.length" empty-text="No people found." @retry="people.load">
      <ul class="lines panel"><li v-for="user in people.items.value" :key="user.id">
        <span class="grow"><strong>{{ user.first_name }} {{ user.last_name }}</strong><small class="muted">{{ user.email }}</small></span>
        <span v-for="role in user.roles" :key="role.id" class="badge">{{ role.name }}</span>
        <span v-if="!user.is_active" class="badge" data-status="cancelled">Inactive</span>
        <button class="btn ghost small" @click="openFor('roles', user)">Roles</button><button class="btn ghost small" @click="openFor('edit', user)">Edit</button><button class="btn ghost small" @click="openFor('message', user)">Message</button>
        <button v-if="user.id !== auth.user.id" class="btn ghost small danger" @click="remove(user)">Delete</button>
      </li></ul>
    </State>
    <Pager :list="people" />
  </template>
  <State v-else-if="tab === 'members'" :loading="memberLoading" :error="memberError" :empty="!memberRows.length" empty-text="No members are assigned to this shop yet." @retry="loadMembers"><ul class="lines panel"><li v-for="member in memberRows" :key="member.user_id"><span class="grow"><strong>{{ member.account ? `${member.account.first_name} ${member.account.last_name}` : member.user_id }}</strong><small class="muted">{{ member.account?.email || member.user_id }}</small></span><span class="badge">{{ member.role }}</span><span v-if="!member.is_active" class="badge" data-status="cancelled">Inactive</span><button class="btn ghost small" @click="modal = { kind: 'editMember', membership: member }">Access</button><button v-if="member.user_id !== auth.user?.id" class="btn ghost small danger" @click="removeMember(member)">Remove</button></li></ul></State>
  <State v-else-if="tab === 'roles'" :error="error" :empty="!roles.length" empty-text="No roles yet." @retry="loadRoles">
    <section class="panel access-intro"><strong>{{ roles.length }} roles</strong><span>{{ perms.length }} available permissions. Select a role to inspect its access.</span></section>
    <ul class="lines panel"><li v-for="role in roles" :key="role.id"><span class="grow"><strong>{{ role.name }}</strong><small class="muted">{{ role.description || 'No role description.' }}</small><small v-if="role.detail"><strong>Permissions ({{ role.detail.permissions?.length || 0 }}):</strong> {{ role.detail.permissions?.map((p) => p.name).join(', ') || 'None assigned' }}</small><small v-else-if="role.permissions"><strong>Permissions ({{ role.permissions.length }}):</strong> {{ role.permissions.map((p) => typeof p === 'string' ? p : p.name).join(', ') || 'None assigned' }}</small></span><button class="btn ghost small" @click="role.detail ? role.detail = null : openRole(role)">{{ role.detail ? 'Hide permissions' : 'Show permissions' }}</button></li></ul>
  </State>
  <State v-else :error="error" :empty="!perms.length" empty-text="No permissions yet." @retry="loadRoles"><section class="panel access-intro"><strong>{{ perms.length }} permissions</strong><span>These permissions can be assigned to roles to control shop access.</span></section><ul class="lines panel"><li v-for="permission in perms" :key="permission.id"><span class="grow"><strong>{{ permission.name }}</strong><small class="muted">{{ permission.description || 'No description provided.' }}</small></span><code>{{ permission.key || permission.code || permission.slug || permission.id }}</code></li></ul></State>
  <FormModal v-if="modal" v-bind="forms[modal.kind]" @saved="saved" @close="modal = null" />
</template>

<style scoped>
.access-intro{display:flex;flex-wrap:wrap;gap:.4rem .75rem;align-items:center;padding:.8rem 1rem;margin-bottom:.75rem}.access-intro strong{color:var(--rose,#a44860)}.access-intro span{color:var(--muted,#7f7075);font-size:.75rem}.lines li code{color:#817589;font-size:.68rem}
</style>
