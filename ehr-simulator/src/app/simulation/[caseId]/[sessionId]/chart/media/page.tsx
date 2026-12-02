import MediaView from "./components/mediaView";

interface MediaPageProps {
  params: Promise<{
    caseId: string;
    sessionId: string;
  }>;
}

const MediaPage = async ({ params }: MediaPageProps) => {
  const { caseId, sessionId } = await params;
  return <MediaView caseId={caseId} sessionId={sessionId} />;
}

export default MediaPage;