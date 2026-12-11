import { lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
import { BlogProvider } from './lib/BlogProvider'
import Layout from './components/Layout'
import Home from './pages/Home'

const Blog = lazy(() => import('./pages/Blog'))
const BlogPost = lazy(() => import('./pages/BlogPost'))
const NotFound = lazy(() => import('./pages/NotFound'))

export default function App() {
  return (
    <BlogProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="blog" element={<Blog />} />
          <Route path="blog/:slug" element={<BlogPost />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BlogProvider>
  )
}
