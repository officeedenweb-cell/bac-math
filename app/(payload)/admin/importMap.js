import { HelpPanel as HelpPanel_6b99ab8a39352da3f3036535cd76ead7 } from '../../../payload/components/HelpPanel'
import { JumpToItem as JumpToItem_2d5317dea1282c20a3891a41fbdb21c8 } from '../../../payload/components/JumpToItem'
import { MathField as MathField_2e0d5f67a28391448bbdc1a3f4e434f5 } from '../../../payload/components/MathField'
import { TestItemLabel as TestItemLabel_90763764f27719f3ab46a4d9aaaa4a35 } from '../../../payload/components/RowLabels'
import { QuizQuestionLabel as QuizQuestionLabel_90763764f27719f3ab46a4d9aaaa4a35 } from '../../../payload/components/RowLabels'
import { PracticeItemLabel as PracticeItemLabel_90763764f27719f3ab46a4d9aaaa4a35 } from '../../../payload/components/RowLabels'
import { FlashcardLabel as FlashcardLabel_90763764f27719f3ab46a4d9aaaa4a35 } from '../../../payload/components/RowLabels'
import { ResultDetails as ResultDetails_7b398965377059f74632cf56fff893b1 } from '../../../payload/components/ResultDetails'
import { MediaFileCheck as MediaFileCheck_2d4afbe9c40147abb164dd9b86adc867 } from '../../../payload/components/MediaFileCheck'
import { TitleRowLabel as TitleRowLabel_90763764f27719f3ab46a4d9aaaa4a35 } from '../../../payload/components/RowLabels'
import { BrandIcon as BrandIcon_9abc6a0eda54972459e8ec55822fafb2 } from '../../../payload/components/Brand'
import { BrandLogo as BrandLogo_9abc6a0eda54972459e8ec55822fafb2 } from '../../../payload/components/Brand'
import { SiteNavLink as SiteNavLink_9abc6a0eda54972459e8ec55822fafb2 } from '../../../payload/components/Brand'
import { WelcomeDashboard as WelcomeDashboard_85b72bc5c0d30238d51de444df4399a6 } from '../../../payload/components/Dashboard'
import { LoginNote as LoginNote_9abc6a0eda54972459e8ec55822fafb2 } from '../../../payload/components/Brand'
import { QuickNavLinks as QuickNavLinks_a5a81e128fc9b1203d38f671255eb51c } from '../../../payload/components/ImportNav'
import { WeeklyNav as WeeklyNav_09c86c37792d3d0b92e042a2dc569490 } from '../../../payload/components/WeeklyNav'
import { AdminFonts as AdminFonts_73534cd7a9ba868db13963a42f5a623d } from '../../../payload/components/AdminFonts'
import { UploadWithProgress as UploadWithProgress_d64939a04e90eb0b45246732947089e6 } from '../../../payload/components/UploadWithProgress'
import { UploadHubView as UploadHubView_7eca3d040fa5ab72fe5d5b19199065f6 } from '../../../payload/components/UploadHub'
import { VideoManagerView as VideoManagerView_a80162b4ad764dc45efebcb81ecc9361 } from '../../../payload/components/VideoManager'
import { TopicsOverviewView as TopicsOverviewView_ef3f41c30b663bfd8e06094ae3216cd1 } from '../../../payload/components/TopicsOverview'
import { CollectionCards as CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1 } from '@payloadcms/next/rsc'
import { S3ClientUploadHandler as S3ClientUploadHandler_f97aa6c64367fa259c5bc0567239ef24 } from '@payloadcms/storage-s3/client'

/** @type import('payload').ImportMap */
export const importMap = {
  "/payload/components/HelpPanel#HelpPanel": HelpPanel_6b99ab8a39352da3f3036535cd76ead7,
  "/payload/components/JumpToItem#JumpToItem": JumpToItem_2d5317dea1282c20a3891a41fbdb21c8,
  "/payload/components/MathField#MathField": MathField_2e0d5f67a28391448bbdc1a3f4e434f5,
  "/payload/components/RowLabels#TestItemLabel": TestItemLabel_90763764f27719f3ab46a4d9aaaa4a35,
  "/payload/components/RowLabels#QuizQuestionLabel": QuizQuestionLabel_90763764f27719f3ab46a4d9aaaa4a35,
  "/payload/components/RowLabels#PracticeItemLabel": PracticeItemLabel_90763764f27719f3ab46a4d9aaaa4a35,
  "/payload/components/RowLabels#FlashcardLabel": FlashcardLabel_90763764f27719f3ab46a4d9aaaa4a35,
  "/payload/components/ResultDetails#ResultDetails": ResultDetails_7b398965377059f74632cf56fff893b1,
  "/payload/components/MediaFileCheck#MediaFileCheck": MediaFileCheck_2d4afbe9c40147abb164dd9b86adc867,
  "/payload/components/RowLabels#TitleRowLabel": TitleRowLabel_90763764f27719f3ab46a4d9aaaa4a35,
  "/payload/components/Brand#BrandIcon": BrandIcon_9abc6a0eda54972459e8ec55822fafb2,
  "/payload/components/Brand#BrandLogo": BrandLogo_9abc6a0eda54972459e8ec55822fafb2,
  "/payload/components/Brand#SiteNavLink": SiteNavLink_9abc6a0eda54972459e8ec55822fafb2,
  "/payload/components/Dashboard#WelcomeDashboard": WelcomeDashboard_85b72bc5c0d30238d51de444df4399a6,
  "/payload/components/Brand#LoginNote": LoginNote_9abc6a0eda54972459e8ec55822fafb2,
  "/payload/components/ImportNav#QuickNavLinks": QuickNavLinks_a5a81e128fc9b1203d38f671255eb51c,
  "/payload/components/WeeklyNav#WeeklyNav": WeeklyNav_09c86c37792d3d0b92e042a2dc569490,
  "/payload/components/AdminFonts#AdminFonts": AdminFonts_73534cd7a9ba868db13963a42f5a623d,
  "/payload/components/UploadWithProgress#UploadWithProgress": UploadWithProgress_d64939a04e90eb0b45246732947089e6,
  "/payload/components/UploadHub#UploadHubView": UploadHubView_7eca3d040fa5ab72fe5d5b19199065f6,
  "/payload/components/VideoManager#VideoManagerView": VideoManagerView_a80162b4ad764dc45efebcb81ecc9361,
  "/payload/components/TopicsOverview#TopicsOverviewView": TopicsOverviewView_ef3f41c30b663bfd8e06094ae3216cd1,
  "@payloadcms/next/rsc#CollectionCards": CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1,
  "@payloadcms/storage-s3/client#S3ClientUploadHandler": S3ClientUploadHandler_f97aa6c64367fa259c5bc0567239ef24
}
