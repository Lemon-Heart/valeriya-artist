import { ref } from 'vue'
import router from '@/router'
import UserProfile from '@/models/UserProfile'
import Module from '@/models/Module'
import Lesson from '@/models/Lesson'
import { buyCourse, buyMarathon } from '@/services/payment'
import { useLoading } from '@/composables/useLoading'
import API_BASE_URL from '@/services/constants'

export default function UserController (auth, modalQueue, sideMenu) {
  const { loading, loadingOn, loadingOff } = useLoading()

  const profile = ref(null)
  const courses = ref(null)
  const marathon = ref(null)
  const errMess = ref('')

  const setError = (error) => {
    errMess.value = error
    setTimeout(() => (errMess.value = ''), 3000)
  }

  const getCourses = async () => {
    loadingOn()
    const response = await fetch(`${API_BASE_URL}/courses`, {
      method: 'GET',
      headers: {
        Authorization: auth.getAuthToken()
      }
    })

    if (response.ok) {
      const res = await response.json()
      if (!res.mess) courses.value = res.map((o) => new Module(o))
      loadingOff()
    } else {
      await refresh(getCourses)
    }
  }

  const getMarathon = async () => {
    loadingOn()
    const response = await fetch(`${API_BASE_URL}/marathon`, {
      method: 'GET',
      headers: {
        Authorization: auth.getAuthToken()
      }
    })

    if (response.ok) {
      const res = await response.json()
      if (!res.mess) {
        marathon.value = {
          lessons: res.lessons.map((o) => new Lesson(o)),
          marathonCompleted: res.marathon_completed
        }
      }
      loadingOff()
    } else {
      await refresh(getMarathon)
    }
  }

  const getProfile = async () => {
    loadingOn()
    const response = await fetch(`${API_BASE_URL}/profile`, {
      method: 'GET',
      headers: {
        Authorization: auth.getAuthToken()
      }
    })

    if (response.ok) {
      const res = await response.json()
      profile.value = new UserProfile(res)
      loadingOff()
    } else {
      await refresh(getProfile)
    }
  }

  const refresh = async (func) => {
    if (!auth.getUuid()) {
      logout()
      loadingOff()
      return
    }

    const response = await fetch(`${API_BASE_URL}/refresh`, {
      method: 'GET',
      headers: {
        uuid: auth.getUuid()
      }
    })

    if (response.ok) {
      const res = await response.json()
      auth.setAuthToken(res.auth_token)
      await func()
    } else {
      logout()
    }
    loadingOff()
  }

  const authAction = async payload => {
    if (!payload) return
    const response = await fetch(`${API_BASE_URL}/auth`, {
      method: 'POST',
      body: payload
    })
    const res = await response.json()
    if (response.ok) {
      auth.setAuthToken(res.auth_token)
      auth.setUuid(res.uuid)

      const checkout = router.currentRoute.value.query.checkout
      if (checkout === 'marathon') {
        await buyMarathon()
      } else if (checkout) {
        const data = new FormData()
        data.append('tariff', checkout)
        await buyCourse(data)
      } else {
        await router.push({ name: 'Profile' })
      }
      modalQueue.removeAll()
    } else setError(res.err)
  }

  const login = async payload => {
    if (!payload) return
    const response = await fetch(`${API_BASE_URL}/login`, {
      method: 'POST',
      body: payload
    })
    const res = await response.json()
    if (response.ok) authAction(payload)
    else setError(res.err)
  }

  const changePass = async payload => {
    if (!payload) return
    const response = await fetch(`${API_BASE_URL}/changepass`, {
      method: 'POST',
      body: payload
    })
    const res = await response.json()
    if (response.ok) return res.mess
    else return res.err
  }

  const restore = async payload => {
    if (!payload) return

    const uuid = router.currentRoute.value.query.uuid

    if (typeof uuid !== 'string' || !uuid) {
      setError('Некорректная ссылка восстановления пароля')
      return
    }

    const response = await fetch(`${API_BASE_URL}/restore`, {
      method: 'POST',
      headers: {
        uuid
      },
      body: payload
    })

    const res = await response.json()

    if (response.ok) return res.mess
    else setError(res.err)
  }

  const logout = async () => {
    auth.clearAuth()
    profile.value = new UserProfile(null)
    router.push({ name: 'Home' })
    sideMenu.close()
  }

  const changeProfileInfo = async payload => {
    loadingOn()
    const response = await fetch(`${API_BASE_URL}/profile/change`, {
      method: 'POST',
      headers: {
        Authorization: auth.getAuthToken()
      },
      body: JSON.stringify(payload)
    })
    const res = await response.json()
    if (response.ok) getProfile()
    else setError(res.err)
    loadingOff()
  }

  const changeProfileAvatar = async (payload) => {
    loadingOn()
    const response = await fetch(`${API_BASE_URL}/profile/avatar`, {
      method: 'POST',
      headers: {
        Authorization: auth.getAuthToken()
      },
      body: payload
    })
    const res = await response.json()
    if (response.ok) getProfile()
    else setError(res.err)
    loadingOff()
  }

  return {
    loading,
    auth: authAction,
    login,
    changePass,
    restore,
    logout,
    profile,
    getProfile,
    courses,
    getCourses,
    marathon,
    getMarathon,
    errMess,
    changeProfileInfo,
    changeProfileAvatar
  }
}
